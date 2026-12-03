namespace KanbanBackend.DTOs;

public record UserDto(
    int Id,
    string Name,
    int AccessLevel
);