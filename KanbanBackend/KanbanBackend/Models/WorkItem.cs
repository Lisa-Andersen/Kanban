namespace KanbanBackend.Models;

public record WorkItem(
    int Id,
    int? FeatureId,
    string Title,
    string? Description,
    State State,
    Priority Priority,
    string Type,
    decimal? EstimatedDays,
    string? UserNote,
    int? ParentWorkItemId,
    int? OwnerId,
    int? SprintDone,
    //DateTime CreatedAt,
    //DateTime? LastUpdated,
    int SortOrder,
    List<WorkTask> Tasks
);