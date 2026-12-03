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
                    OwnerID,
                    SprintDone,
                    SortOrder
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
                    @OwnerID,
                    @SprintDone,
                    (
                        SELECT ISNULL(MAX(SortOrder), -1) + 1
                        FROM dbo.WorkItems WITH (UPDLOCK, HOLDLOCK)
                        WHERE StateID = @StateID
                    )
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

            int? sprintDone = workItem.State == State.Done
                ? await GetCurrentSprintAsync(connection, transaction)
                : null;

            command.Parameters.AddWithValue(
                "@SprintDone", (object?)sprintDone ?? DBNull.Value);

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

        using var transaction = connection.BeginTransaction();

        try
        {
            const string sql = """
            DECLARE @Deleted TABLE (
                StateID INT,
                SortOrder INT
            );

            DELETE FROM dbo.WorkItems
            OUTPUT DELETED.StateID, DELETED.SortOrder
            INTO @Deleted
            WHERE WorkItemID = @WorkItemID;

            IF NOT EXISTS (SELECT 1 FROM @Deleted)
            BEGIN
                SELECT CAST(0 AS BIT);
                RETURN;
            END;

            UPDATE w
            SET SortOrder = w.SortOrder - 1
            FROM dbo.WorkItems AS w
            INNER JOIN @Deleted AS d
                ON w.StateID = d.StateID
            WHERE w.SortOrder > d.SortOrder;

            SELECT CAST(1 AS BIT);
            """;

            await using var command = new SqlCommand(
                sql, connection, transaction);

            command.Parameters.AddWithValue("@WorkItemID", id);

            bool deleted = (bool)(await command.ExecuteScalarAsync()
                ?? throw new InvalidOperationException("Delete failed."));

            await transaction.CommitAsync();

            return deleted;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<bool> MoveWorkItemAsync(
    int id, State state, int sortOrder)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var transaction = connection.BeginTransaction(
            System.Data.IsolationLevel.Serializable);

        try
        {
            const string sql = """
            DECLARE @OldStateID INT;
            DECLARE @OldSortOrder INT;
            DECLARE @MaxSortOrder INT;

            SELECT
                @OldStateID = StateID,
                @OldSortOrder = SortOrder
            FROM dbo.WorkItems WITH (UPDLOCK, HOLDLOCK)
            WHERE WorkItemID = @WorkItemID;

            IF @OldStateID IS NULL
            BEGIN
                SELECT CAST(0 AS BIT);
                RETURN;
            END;

            SELECT @MaxSortOrder = ISNULL(MAX(SortOrder), -1)
            FROM dbo.WorkItems WITH (UPDLOCK, HOLDLOCK)
            WHERE StateID = @StateID;

            IF @OldStateID <> @StateID
                SET @MaxSortOrder = @MaxSortOrder + 1;

            IF @SortOrder < 0 OR @SortOrder > @MaxSortOrder
                THROW 50001, 'Invalid SortOrder.', 1;

            IF @OldStateID = @StateID
            BEGIN
                -- Moving upwards
                IF @SortOrder < @OldSortOrder
                BEGIN
                    UPDATE dbo.WorkItems
                    SET SortOrder = SortOrder + 1
                    WHERE StateID = @StateID
                        AND SortOrder >= @SortOrder
                        AND SortOrder < @OldSortOrder;
                END;

                -- Moving downwards
                ELSE IF @SortOrder > @OldSortOrder
                BEGIN
                    UPDATE dbo.WorkItems
                    SET SortOrder = SortOrder - 1
                    WHERE StateID = @StateID
                        AND SortOrder > @OldSortOrder
                        AND SortOrder <= @SortOrder;
                END;
            END;
            ELSE
            BEGIN
                -- Close the gap in the original column
                UPDATE dbo.WorkItems
                SET SortOrder = SortOrder - 1
                WHERE StateID = @OldStateID
                    AND SortOrder > @OldSortOrder;

                -- Make room in the destination column
                UPDATE dbo.WorkItems
                SET SortOrder = SortOrder + 1
                WHERE StateID = @StateID
                    AND SortOrder >= @SortOrder;
            END;

            UPDATE dbo.WorkItems
            SET
                StateID = @StateID,
                SortOrder = @SortOrder,
                SprintDone = CASE
                    WHEN @OldStateID <> @DoneStateID
                        AND @StateID = @DoneStateID
                        THEN @CurrentSprint
                    WHEN @StateID <> @DoneStateID
                        THEN NULL
                    ELSE SprintDone
                END,
                UpdatedAt = SYSUTCDATETIME()
            WHERE WorkItemID = @WorkItemID;

            SELECT CAST(1 AS BIT);
            """;

            await using var command = new SqlCommand(
                sql, connection, transaction);

            command.Parameters.AddWithValue("@WorkItemID", id);
            command.Parameters.AddWithValue("@StateID", (int)state);
            command.Parameters.AddWithValue("@SortOrder", sortOrder);
            int currentSprint = await GetCurrentSprintAsync(
                connection, transaction);

            command.Parameters.AddWithValue(
                "@CurrentSprint", currentSprint);

            command.Parameters.AddWithValue(
                "@DoneStateID", (int)State.Done);

            bool moved = (bool)(await command.ExecuteScalarAsync()
                ?? throw new InvalidOperationException("Move failed."));

            await transaction.CommitAsync();

            return moved;
        }
        catch (SqlException ex) when (ex.Number == 50001)
        {
            await transaction.RollbackAsync();
            throw new ArgumentException("Invalid SortOrder.", ex);
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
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

    private static async Task<int> GetCurrentSprintAsync(
    SqlConnection connection,
    SqlTransaction transaction)
    {
        const string sql = """
        SELECT CAST(SettingValue AS DATE)
        FROM dbo.Settings
        WHERE SettingName = 'FirstSprintStart';
        """;

        await using var command = new SqlCommand(
            sql, connection, transaction);

        var result = await command.ExecuteScalarAsync();

        if (result is not DateTime startDate)
            throw new InvalidOperationException(
                "FirstSprintStart setting is missing or invalid.");

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(
            "Europe/Copenhagen");

        var today = TimeZoneInfo.ConvertTimeFromUtc(
            DateTime.UtcNow, timeZone).Date;

        int days = (today - startDate.Date).Days;

        if (days < 0)
            throw new InvalidOperationException(
                "The first sprint has not started yet.");

        return days / 7 + 1;
    }
}