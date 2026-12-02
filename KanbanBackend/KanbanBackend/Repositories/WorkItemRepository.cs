using KanbanBackend.Models;
using Microsoft.Data.SqlClient;
using KanbanBackend.Repositories.Interfaces;

namespace KanbanBackend.Repositories;

public class WorkItemRepository : IWorkItemRepository
{
    private readonly string _connectionString;

    public WorkItemRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string is missing.");
    }

    public async Task<List<WorkItem>> GetAllWorkItemsAsync()
    {
        Dictionary<int, WorkItem> workItems = new();

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
            SELECT 
                f.FeatureID,
                f.Title AS FeatureTitle,
                f.Description AS FeatureDescription,
                w.WorkItemID,
                w.Title AS WorkItemTitle,
                w.StateID,
                s.Name AS WorkItemState,
                w.Description AS WorkItemDescription,
                w.PriorityID,
                p.Name AS WorkItemPriority,
                w.Type AS WorkItemType,
                w.EstimatedDays AS WorkItemEstimatedDays,
                w.ParentWorkItemID,
                w.OwnerID,
                u.Name AS WorkItemOwner,
                w.UserNote,
                w.SprintDone,
                w.SortOrder,
                t.TaskID,
                t.Title AS TaskTitle,
                t.Done AS TaskDone
            FROM dbo.WorkItems AS w
            LEFT JOIN dbo.Features AS f
                ON w.FeatureID = f.FeatureID
            INNER JOIN dbo.States AS s
                ON w.StateID = s.StateID
            INNER JOIN dbo.Priorities AS p
                ON w.PriorityID = p.PriorityID
            LEFT JOIN dbo.Users AS u
                ON w.OwnerID = u.UserID
            LEFT JOIN dbo.Tasks AS t
                ON w.WorkItemID = t.WorkItemID
            ORDER BY
                w.StateID,
                w.SortOrder,
                w.PriorityID,
                w.FeatureID,
                w.WorkItemID,
                t.TaskID;
            """;

        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();

        // Temporary debugging
        Console.WriteLine($"Server: {connection.DataSource}");
        Console.WriteLine($"Database: {connection.Database}");
        Console.WriteLine($"Has rows: {reader.HasRows}");
        // TMP Debug End

        while (await reader.ReadAsync())
        {
            int workItemId = reader.GetInt32(
                reader.GetOrdinal("WorkItemID"));

            if (!workItems.TryGetValue(workItemId, out var workItem))
            {
                workItem = new WorkItem(
                    Id: workItemId,
                    FeatureId: reader["FeatureID"] as int?,
                    Title: (string)reader["WorkItemTitle"],
                    Description: reader["WorkItemDescription"] as string,
                    State: (State)(int)reader["StateID"],
                    Priority: (Priority)(int)reader["PriorityID"],
                    Type: (string)reader["WorkItemType"],
                    EstimatedDays: reader["WorkItemEstimatedDays"] as decimal?,
                    UserNote: reader["UserNote"] as string,
                    ParentWorkItemId: reader["ParentWorkItemID"] as int?,
                    OwnerId: reader["OwnerID"] as int?,
                    SprintDone: reader["SprintDone"] as int?,
                    //CreatedAt: (DateTime)reader["CreatedAt"],
                    //LastUpdated: reader["UpdatedAt"] as DateTime?,
                    SortOrder: (int)reader["SortOrder"],
                    Tasks: new List<WorkTask>()
                );

                workItems.Add(workItemId, workItem);
            }

            if (reader["TaskID"] != DBNull.Value)
            {
                workItem.Tasks.Add(new WorkTask(
                    Id: (int)reader["TaskID"],
                    Title: (string)reader["TaskTitle"],
                    Done: (bool)reader["TaskDone"]
                ));
            }
        }

        Console.WriteLine($"Repository count: {workItems.Count}"); //TMP Code

        return workItems.Values.ToList();
    }

    public async Task<int> CreateWorkItemAsync(WorkItem workItem)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var transaction = connection.BeginTransaction();

        try
        {
            const string sql = """
            INSERT INTO dbo.WorkItems (
                FeatureID,
                Title,
                Description,
                StateID,
                PriorityID,
                Type,
                EstimatedDays,
                UserNote,
                ParentWorkItemID,
                OwnerID
            )
            OUTPUT INSERTED.WorkItemID
            VALUES (
                @FeatureID,
                @Title,
                @Description,
                @StateID,
                @PriorityID,
                @Type,
                @EstimatedDays,
                @UserNote,
                @ParentWorkItemID,
                @OwnerID
            );
            """;

            await using var command = new SqlCommand(sql, connection, transaction);

            command.Parameters.AddWithValue("@FeatureID", (object?)workItem.FeatureId ?? DBNull.Value);
            command.Parameters.AddWithValue("@Title", workItem.Title);
            command.Parameters.AddWithValue("@Description", (object?)workItem.Description ?? DBNull.Value);
            command.Parameters.AddWithValue("@StateID", (int)workItem.State);
            command.Parameters.AddWithValue("@PriorityID", (int)workItem.Priority);
            command.Parameters.AddWithValue("@Type", workItem.Type);
            command.Parameters.AddWithValue("@EstimatedDays", (object?)workItem.EstimatedDays ?? DBNull.Value);
            command.Parameters.AddWithValue("@UserNote", (object?)workItem.UserNote ?? DBNull.Value);
            command.Parameters.AddWithValue("@ParentWorkItemID", (object?)workItem.ParentWorkItemId ?? DBNull.Value);
            command.Parameters.AddWithValue("@OwnerID", (object?)workItem.OwnerId ?? DBNull.Value);

            int workItemId = (int)(await command.ExecuteScalarAsync()
                ?? throw new InvalidOperationException("Failed to create WorkItem."));

            const string taskSql = """
            INSERT INTO dbo.Tasks (
                WorkItemID,
                Title,
                Done
            )
            VALUES (
                @WorkItemID,
                @Title,
                @Done
            );
            """;

            foreach (var task in workItem.Tasks)
            {
                await using var taskCommand = new SqlCommand(
                    taskSql, connection, transaction);

                taskCommand.Parameters.AddWithValue("@WorkItemID", workItemId);
                taskCommand.Parameters.AddWithValue("@Title", task.Title);
                taskCommand.Parameters.AddWithValue("@Done", task.Done);

                await taskCommand.ExecuteNonQueryAsync();
            }

            await transaction.CommitAsync();

            return workItemId;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> UpdateWorkItemAsync(WorkItem workItem)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var transaction = connection.BeginTransaction();

        try
        {
            const string sql = """
            UPDATE dbo.WorkItems
            SET
                FeatureID = @FeatureID,
                Title = @Title,
                Description = @Description,
                PriorityID = @PriorityID,
                Type = @Type,
                EstimatedDays = @EstimatedDays,
                UserNote = @UserNote,
                ParentWorkItemID = @ParentWorkItemID,
                OwnerID = @OwnerID,
                UpdatedAt = SYSUTCDATETIME()
            WHERE WorkItemID = @WorkItemID;
            """;

            await using var command = new SqlCommand(
                sql, connection, transaction);

            command.Parameters.AddWithValue("@WorkItemID", workItem.Id);
            command.Parameters.AddWithValue("@FeatureID", (object?)workItem.FeatureId ?? DBNull.Value);
            command.Parameters.AddWithValue("@Title", workItem.Title);
            command.Parameters.AddWithValue("@Description", (object?)workItem.Description ?? DBNull.Value);
            command.Parameters.AddWithValue("@PriorityID", (int)workItem.Priority);
            command.Parameters.AddWithValue("@Type", workItem.Type);
            command.Parameters.AddWithValue("@EstimatedDays", (object?)workItem.EstimatedDays ?? DBNull.Value);
            command.Parameters.AddWithValue("@UserNote", (object?)workItem.UserNote ?? DBNull.Value);
            command.Parameters.AddWithValue("@ParentWorkItemID", (object?)workItem.ParentWorkItemId ?? DBNull.Value);
            command.Parameters.AddWithValue("@OwnerID", (object?)workItem.OwnerId ?? DBNull.Value);

            int affectedRows = await command.ExecuteNonQueryAsync();

            if (affectedRows == 0)
            {
                await transaction.RollbackAsync();
                return false;
            }

            await UpdateTasksAsync(workItem, connection, transaction);

            await transaction.CommitAsync();

            return true;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> DeleteWorkItemAsync(int id)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
        DELETE FROM dbo.WorkItems
        WHERE WorkItemID = @WorkItemID;
        """;

        await using var command = new SqlCommand(sql, connection);

        command.Parameters.AddWithValue("@WorkItemID", id);

        int affectedRows = await command.ExecuteNonQueryAsync();

        return affectedRows > 0;
    }

    public Task<bool> MoveWorkItemAsync(int id, State state, int sortOrder)
    {
        throw new NotImplementedException();
    }

    private async Task UpdateTasksAsync(
    WorkItem workItem,
    SqlConnection connection,
    SqlTransaction transaction)
    {
        // Retrieve existing Task IDs
        HashSet<int> existingTaskIds = new();

        const string selectSql = """
        SELECT TaskID
        FROM dbo.Tasks
        WHERE WorkItemID = @WorkItemID;
        """;

        await using (var command = new SqlCommand(
            selectSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@WorkItemID", workItem.Id);

            await using var reader = await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                existingTaskIds.Add(reader.GetInt32(0));
            }
        }

        // Identify Tasks included in the request
        HashSet<int> incomingTaskIds = new();

        foreach (var task in workItem.Tasks)
        {
            if (task.Id == 0)
                continue;

            if (!existingTaskIds.Contains(task.Id))
                throw new ArgumentException(
                    $"Task {task.Id} does not belong to this WorkItem.");

            if (!incomingTaskIds.Add(task.Id))
                throw new ArgumentException(
                    $"Task {task.Id} appears multiple times.");
        }

        // Delete omitted Tasks
        const string deleteSql = """
        DELETE FROM dbo.Tasks
        WHERE TaskID = @TaskID
          AND WorkItemID = @WorkItemID;
        """;

        foreach (int taskId in existingTaskIds.Except(incomingTaskIds))
        {
            await using var command = new SqlCommand(
                deleteSql, connection, transaction);

            command.Parameters.AddWithValue("@TaskID", taskId);
            command.Parameters.AddWithValue("@WorkItemID", workItem.Id);

            await command.ExecuteNonQueryAsync();
        }

        // Insert new Tasks
        const string insertSql = """
        INSERT INTO dbo.Tasks (
            WorkItemID,
            Title,
            Done
        )
        VALUES (
            @WorkItemID,
            @Title,
            @Done
        );
        """;

        // Update existing Tasks
        const string updateSql = """
        UPDATE dbo.Tasks
        SET
            Title = @Title,
            Done = @Done
        WHERE TaskID = @TaskID
          AND WorkItemID = @WorkItemID;
        """;

        foreach (var task in workItem.Tasks)
        {
            bool isNewTask = task.Id == 0;

            await using var command = new SqlCommand(
                isNewTask ? insertSql : updateSql,
                connection,
                transaction);

            command.Parameters.AddWithValue("@WorkItemID", workItem.Id);
            command.Parameters.AddWithValue("@Title", task.Title);
            command.Parameters.AddWithValue("@Done", task.Done);

            if (!isNewTask)
            {
                command.Parameters.AddWithValue("@TaskID", task.Id);
            }

            await command.ExecuteNonQueryAsync();
        }
    }
}