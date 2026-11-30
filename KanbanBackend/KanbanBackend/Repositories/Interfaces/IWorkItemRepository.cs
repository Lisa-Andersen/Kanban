using KanbanBackend.Models;

namespace KanbanBackend.Repositories.Interfaces;

public interface IWorkItemRepository
{
    Task<List<WorkItem>> GetAllWorkItemsAsync();
}