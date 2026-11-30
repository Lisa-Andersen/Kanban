namespace KanbanBackend.DTOs;

public record WorkItemDto(
    int Id,
    int? FeatureId,
    string Title,
    string? Description,
    int StateId,
    string State,
    int PriorityId,
    string Priority,
    string Type,
    decimal? EstimatedDays,
    string? UserNote,
    int? ParentWorkItemId,
    int? OwnerId,
    int? SprintDone,
    int SortOrder,
    List<WorkTaskDto> Tasks
);