using KanbanBackend.DTOs;
using KanbanBackend.Models;
using KanbanBackend.Repositories.Interfaces;
using KanbanBackend.Services.Interfaces;

namespace KanbanBackend.Services;

public class WorkItemService : IWorkItemService
{
    private readonly IWorkItemRepository _repository;

    public WorkItemService(IWorkItemRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<WorkItemDto>> GetAllWorkItemsAsync()
    {
        var workItems = await _repository.GetAllWorkItemsAsync();

        return workItems.Select(MapToDto).ToList();
    }

    private static WorkItemDto MapToDto(WorkItem workItem)
    {
        return new WorkItemDto(
            Id: workItem.Id,
            FeatureId: workItem.FeatureId,
            Title: workItem.Title,
            Description: workItem.Description,
            StateId: (int)workItem.State,
            State: workItem.State.ToString(),
            PriorityId: (int)workItem.Priority,
            Priority: workItem.Priority.ToString(),
            Type: workItem.Type,
            EstimatedDays: workItem.EstimatedDays,
            UserNote: workItem.UserNote,
            ParentWorkItemId: workItem.ParentWorkItemId,
            OwnerId: workItem.OwnerId,
            SprintDone: workItem.SprintDone,
            SortOrder: workItem.SortOrder,
            Tasks: workItem.Tasks.Select(MapTaskToDto).ToList()
        );
    }

    private static WorkTaskDto MapTaskToDto(WorkTask task)
    {
        return new WorkTaskDto(
            Id: task.Id,
            Title: task.Title,
            Done: task.Done
        );
    }
}