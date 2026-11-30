namespace KanbanBackend.Models;

public record Feature(
    int Id,
    string Title,
    string? Description,
    List<WorkItem> WorkItems
);