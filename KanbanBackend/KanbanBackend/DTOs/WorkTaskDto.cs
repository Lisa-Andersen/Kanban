namespace KanbanBackend.DTOs;

public record WorkTaskDto(
    int Id,
    string Title,
    bool Done
);