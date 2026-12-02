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

    public Task<bool> UpdateWorkItemAsync(WorkItem workItem)
    {
        throw new NotImplementedException();
    }

    public Task<bool> DeleteWorkItemAsync(int id)
    {
        throw new NotImplementedException();

    }

    public Task<bool> MoveWorkItemAsync(int id, State state, int sortOrder)
    {
        throw new NotImplementedException();
    }
}