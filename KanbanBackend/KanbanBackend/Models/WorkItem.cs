namespace KanbanBackend.Models;
public abstract record WorkItem(int Id, string Title, string Description, int State, int Priority, string Type, int EstimatedDays, string UserNote, int ParentWorkItem, DateTime CreatedAt, DateTime LastUpdated, int SortOrder);
