using KanbanBackend.DTOs;

namespace KanbanBackend.Services.Interfaces;

public interface IWorkItemService
{
    Task<List<WorkItemDto>> GetAllWorkItemsAsync();
}