namespace KanbanBackend.Models;

public record Feature(
    int Id,
    string Title,
    string? Description,
    //bool Status, //remove comment when needed
    List<WorkItem> WorkItems
);