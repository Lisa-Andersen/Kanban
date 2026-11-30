namespace KanbanBackend.Models;

public record User(
    int Id,
    string Name,
    int AccessLevel
);