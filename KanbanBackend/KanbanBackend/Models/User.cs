namespace KanbanBackend.Models;

public record User(
    int Id,
    string Name,
    //string Email, //remove comment when needed
    //string Password, //remove comment when needed
    AccessLevel AccessLevel
);