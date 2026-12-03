using KanbanBackend.DTOs;
using KanbanBackend.Models;
using KanbanBackend.Repositories.Interfaces;
using KanbanBackend.Services.Interfaces;

namespace KanbanBackend.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _repository;

    public UserService(IUserRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<UserDto>> GetAllUsersAsync()
    {
        var users = await _repository.GetAllUsersAsync();

        return users.Select(MapToDto).ToList();
    }

    public async Task<UserDto?> GetUserByIdAsync(int id)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid User ID.");

        var user = await _repository.GetUserByIdAsync(id);

        return user is null ? null : MapToDto(user);
    }

    public async Task<int> CreateUserAsync(
        int actingUserId, UserDto userDto)
    {
        ValidateUser(userDto);

        var actingUser = await GetActingUserAsync(actingUserId);

        ValidatePermission(
            actingUser.AccessLevel,
            (AccessLevel)userDto.AccessLevel);

        var user = MapToModel(userDto, 0);

        return await _repository.CreateUserAsync(user);
    }

    public async Task<bool> UpdateUserAsync(
        int actingUserId, int id, UserDto userDto)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid User ID.");

        ValidateUser(userDto);

        var actingUser = await GetActingUserAsync(actingUserId);
        var existingUser = await _repository.GetUserByIdAsync(id);

        if (existingUser is null)
            return false;

        ValidatePermission(
            actingUser.AccessLevel,
            existingUser.AccessLevel);

        ValidatePermission(
            actingUser.AccessLevel,
            (AccessLevel)userDto.AccessLevel);

        var user = MapToModel(userDto, id);

        return await _repository.UpdateUserAsync(user);
    }

    public async Task<bool> DeleteUserAsync(
        int actingUserId, int id)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid User ID.");

        var actingUser = await GetActingUserAsync(actingUserId);
        var existingUser = await _repository.GetUserByIdAsync(id);

        if (existingUser is null)
            return false;

        ValidatePermission(
            actingUser.AccessLevel,
            existingUser.AccessLevel);

        return await _repository.DeleteUserAsync(id);
    }

    // Mapping helpers

    private static UserDto MapToDto(User user)
    {
        return new UserDto(
            Id: user.Id,
            Name: user.Name,
            AccessLevel: (int)user.AccessLevel
        );
    }

    private static User MapToModel(UserDto dto, int id)
    {
        return new User(
            Id: id,
            Name: dto.Name,
            AccessLevel: (AccessLevel)dto.AccessLevel
        );
    }

    // Validation helpers

    private static void ValidateUser(UserDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            throw new ArgumentException("Name is required.");

        if (dto.Name.Length > 100)
            throw new ArgumentException("Name is too long.");

        if (!Enum.IsDefined(typeof(AccessLevel), dto.AccessLevel))
            throw new ArgumentException("Invalid access level.");
    }

    private async Task<User> GetActingUserAsync(int actingUserId)
    {
        if (actingUserId <= 0)
            throw new ArgumentException("Invalid acting User ID.");

        var user = await _repository.GetUserByIdAsync(actingUserId);

        if (user is null ||
            !Enum.IsDefined(typeof(AccessLevel), user.AccessLevel))
            throw new UnauthorizedAccessException(
                "Invalid acting user.");

        return user;
    }

    private static void ValidatePermission(
        AccessLevel actingLevel, AccessLevel targetLevel)
    {
        if (!Enum.IsDefined(typeof(AccessLevel), targetLevel) ||
            (int)actingLevel >= (int)targetLevel)
            throw new UnauthorizedAccessException(
                "Insufficient permissions.");
    }
}