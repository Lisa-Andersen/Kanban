using KanbanBackend.DTOs;

namespace KanbanBackend.Services.Interfaces;

public interface IWorkItemService
{
    Task<List<WorkItemDto>> GetAllWorkItemsAsync();

    Task<int> CreateWorkItemAsync(WorkItemDto workItemDto);

    Task<bool> UpdateWorkItemAsync(int id, WorkItemDto workItemDto);

    Task<bool> DeleteWorkItemAsync(int id);
    Task<bool> MoveWorkItemAsync(int id, WorkItemDto workItemDto);
}