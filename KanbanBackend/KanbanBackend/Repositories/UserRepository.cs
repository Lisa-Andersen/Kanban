using KanbanBackend.Models;
using Microsoft.Data.SqlClient;
using KanbanBackend.Repositories.Interfaces;

namespace KanbanBackend.Repositories;

public class UserRepository : IUserRepository
{
    private readonly string _connectionString;

    public UserRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string is missing.");
    }

    public async Task<List<User>> GetAllUsersAsync()
    {
        List<User> users = new();

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
            SELECT UserID, Name, AccessLevel
            FROM dbo.Users
            ORDER BY UserID;
            """;

        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            users.Add(MapUser(reader));
        }

        return users;
    }

    public async Task<User?> GetUserByIdAsync(int id)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
            SELECT UserID, Name, AccessLevel
            FROM dbo.Users
            WHERE UserID = @UserID;
            """;

        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@UserID", id);

        await using var reader = await command.ExecuteReaderAsync();

        if (!await reader.ReadAsync())
            return null;

        return MapUser(reader);
    }

    public async Task<int> CreateUserAsync(User user)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
        INSERT INTO dbo.Users (Name, AccessLevel)
        OUTPUT INSERTED.UserID
        VALUES (@Name, @AccessLevel);
        """;

        await using var command = new SqlCommand(sql, connection);

        command.Parameters.AddWithValue("@Name", user.Name);
        command.Parameters.AddWithValue("@AccessLevel", (int)user.AccessLevel);

        return (int)(await command.ExecuteScalarAsync()
            ?? throw new InvalidOperationException("Failed to create User."));
    }

    public async Task<bool> UpdateUserAsync(User user)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        const string sql = """
        UPDATE dbo.Users
        SET
            Name = @Name,
            AccessLevel = @AccessLevel
        WHERE UserID = @UserID;
        """;

        await using var command = new SqlCommand(sql, connection);

        command.Parameters.AddWithValue("@UserID", user.Id);
        command.Parameters.AddWithValue("@Name", user.Name);
        command.Parameters.AddWithValue("@AccessLevel", (int)user.AccessLevel);

        return await command.ExecuteNonQueryAsync() > 0;
    }

    public async Task<bool> DeleteUserAsync(int id)
    {
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var transaction = connection.BeginTransaction();

        try
        {
            const string unassignSql = """
            UPDATE dbo.WorkItems
            SET
                OwnerID = NULL,
                UpdatedAt = SYSUTCDATETIME()
            WHERE OwnerID = @UserID;
            """;

            await using var unassignCommand = new SqlCommand(
                unassignSql, connection, transaction);

            unassignCommand.Parameters.AddWithValue("@UserID", id);

            await unassignCommand.ExecuteNonQueryAsync();

            const string deleteSql = """
            DELETE FROM dbo.Users
            WHERE UserID = @UserID;
            """;

            await using var deleteCommand = new SqlCommand(
                deleteSql, connection, transaction);

            deleteCommand.Parameters.AddWithValue("@UserID", id);

            int affectedRows = await deleteCommand.ExecuteNonQueryAsync();

            await transaction.CommitAsync();

            return affectedRows > 0;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    private static User MapUser(SqlDataReader reader)
    {
        return new User(
            Id: (int)reader["UserID"],
            Name: (string)reader["Name"],
            AccessLevel: (AccessLevel)(int)reader["AccessLevel"]
        );
    }
}