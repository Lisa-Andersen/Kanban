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

    public async Task<bool> MoveWorkItemAsync(
    int id, WorkItemDto workItemDto)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid WorkItem ID.");

        if (!Enum.IsDefined(typeof(State), workItemDto.StateId))
            throw new ArgumentException("Invalid state.");

        if (workItemDto.SortOrder < 0)
            throw new ArgumentException("Invalid SortOrder.");

        return await _repository.MoveWorkItemAsync(
            id,
            (State)workItemDto.StateId,
            workItemDto.SortOrder
        );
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

    public async Task<int> CreateWorkItemAsync(WorkItemDto workItemDto)
    {
        ValidateWorkItem(workItemDto);

        if (!Enum.IsDefined(typeof(State), workItemDto.StateId))
            throw new ArgumentException("Invalid state.");

        var workItem = MapToModel(workItemDto, 0);

        return await _repository.CreateWorkItemAsync(workItem);
    }

    public async Task<bool> UpdateWorkItemAsync(
    int id, WorkItemDto workItemDto)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid WorkItem ID.");

        ValidateWorkItem(workItemDto);

        if (workItemDto.ParentWorkItemId == id)
            throw new ArgumentException("A WorkItem cannot be its own parent.");

        if (workItemDto.Tasks.Any(task => task.Id < 0))
            throw new ArgumentException("Invalid Task ID.");

        var workItem = MapToModel(workItemDto, id);

        return await _repository.UpdateWorkItemAsync(workItem);
    }

    public async Task<bool> DeleteWorkItemAsync(int id)
    {
        if (id <= 0)
            throw new ArgumentException("Invalid WorkItem ID.");

        return await _repository.DeleteWorkItemAsync(id);
    }

    private static WorkTaskDto MapTaskToDto(WorkTask task)
    {
        return new WorkTaskDto(
            Id: task.Id,
            Title: task.Title,
            Done: task.Done
        );
    }

    private static void ValidateWorkItem(WorkItemDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("Title is required.");

        if (!Enum.IsDefined(typeof(Priority), dto.PriorityId))
            throw new ArgumentException("Invalid priority.");

        if (dto.Type is not ("UserStory" or "Bug"))
            throw new ArgumentException("Invalid work item type.");

        if (dto.EstimatedDays < 0)
            throw new ArgumentException("Estimated days cannot be negative.");

        if (dto.Tasks is null)
            throw new ArgumentException("Tasks must be provided.");

        if (dto.Tasks.Any(task => task is null ||
            string.IsNullOrWhiteSpace(task.Title)))
            throw new ArgumentException("Tasks must have a title.");
    }

    private static WorkItem MapToModel(WorkItemDto dto, int id)
    {
        bool isNew = id == 0;

        return new WorkItem(
            Id: id,
            FeatureId: dto.FeatureId,
            Title: dto.Title,
            Description: dto.Description,
            State: (State)dto.StateId,
            Priority: (Priority)dto.PriorityId,
            Type: dto.Type,
            EstimatedDays: dto.EstimatedDays,
            UserNote: dto.UserNote,
            ParentWorkItemId: dto.ParentWorkItemId,
            OwnerId: dto.OwnerId,
            SprintDone: isNew ? null : dto.SprintDone,
            SortOrder: isNew ? 0 : dto.SortOrder,
            Tasks: dto.Tasks.Select(task => new WorkTask(
                Id: isNew ? 0 : task.Id,
                Title: task.Title,
                Done: task.Done
            )).ToList()
        );
    }
}