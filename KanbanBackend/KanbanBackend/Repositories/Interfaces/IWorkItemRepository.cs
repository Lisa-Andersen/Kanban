using KanbanBackend.Models;

namespace KanbanBackend.Repositories.Interfaces;

public interface IWorkItemRepository
{
    Task<List<WorkItem>> GetAllWorkItemsAsync();

    Task<int> CreateWorkItemAsync(WorkItem workItem);

    Task<bool> UpdateWorkItemAsync(WorkItem workItem);

    Task<bool> DeleteWorkItemAsync(int id);

    Task<bool> MoveWorkItemAsync(int id, State state, int sortOrder);
}