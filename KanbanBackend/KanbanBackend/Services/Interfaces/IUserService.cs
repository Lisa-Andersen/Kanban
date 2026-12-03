using KanbanBackend.DTOs;

namespace KanbanBackend.Services.Interfaces;

public interface IUserService
{
    Task<List<UserDto>> GetAllUsersAsync();
    Task<UserDto?> GetUserByIdAsync(int id);
    Task<int> CreateUserAsync(int actingUserId, UserDto userDto);
    Task<bool> UpdateUserAsync(int actingUserId, int id, UserDto userDto);
    Task<bool> DeleteUserAsync(int actingUserId, int id);
}