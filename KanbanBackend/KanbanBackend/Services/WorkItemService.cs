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

        Console.WriteLine($"Service received: {workItems.Count}");  //TMP Code

        var dtos = workItems.Select(MapToDto).ToList(); //TMP Code

        Console.WriteLine($"Service returning: {dtos.Count}");  //TMP Code

        return dtos;  //TMP Code

        //return workItems.Select(MapToDto).ToList(); //Comment in again when needed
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

    public async Task<int> CreateWorkItemAsync(WorkItemDto workItemDto)
    {
        if (string.IsNullOrWhiteSpace(workItemDto.Title))
            throw new ArgumentException("Title is required.");

        if (!Enum.IsDefined(typeof(State), workItemDto.StateId))
            throw new ArgumentException("Invalid state.");

        if (!Enum.IsDefined(typeof(Priority), workItemDto.PriorityId))
            throw new ArgumentException("Invalid priority.");

        if (workItemDto.Type is not ("UserStory" or "Bug"))
            throw new ArgumentException("Invalid work item type.");

        if (workItemDto.EstimatedDays < 0)
            throw new ArgumentException("Estimated days cannot be negative.");

        if (workItemDto.Tasks is null)
            throw new ArgumentException("Tasks must be provided.");

        if (workItemDto.Tasks.Any(task => string.IsNullOrWhiteSpace(task.Title)))
            throw new ArgumentException("Tasks must have a title.");

        var workItem = new WorkItem(
            Id: 0,
            FeatureId: workItemDto.FeatureId,
            Title: workItemDto.Title,
            Description: workItemDto.Description,
            State: (State)workItemDto.StateId,
            Priority: (Priority)workItemDto.PriorityId,
            Type: workItemDto.Type,
            EstimatedDays: workItemDto.EstimatedDays,
            UserNote: workItemDto.UserNote,
            ParentWorkItemId: workItemDto.ParentWorkItemId,
            OwnerId: workItemDto.OwnerId,
            SprintDone: null,
            SortOrder: 0,
            Tasks: workItemDto.Tasks.Select(task => new WorkTask(
                Id: 0,
                Title: task.Title,
                Done: task.Done
            )).ToList()
        );

        return await _repository.CreateWorkItemAsync(workItem);
    }
}