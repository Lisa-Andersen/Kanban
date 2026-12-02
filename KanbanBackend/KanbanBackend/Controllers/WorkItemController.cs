
using KanbanBackend.DTOs;
using KanbanBackend.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace KanbanBackend.Controllers;

[ApiController]
[Route("api/workitems")]
public class WorkItemController : ControllerBase
{
    private readonly IWorkItemService _service;

    public WorkItemController(IWorkItemService service)
    {
        _service = service;
    }

    [HttpPost]
    public IActionResult NewUserStory()
    {
        return StatusCode(501, "Not implemented yet");
    }

    [HttpPut("{id}")]
    public IActionResult UpdateUserStory(int id)
    {
        return StatusCode(501, "Not implemented yet");
    }

    [HttpPut("{id}/move")]
    public IActionResult MoveUserStory(int id)
    {
        return StatusCode(501, "Not implemented yet");
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteUserStory(int id)
    {
        return StatusCode(501, "Not implemented yet");
    }

    [HttpGet]
    public async Task<ActionResult<List<WorkItemDto>>> GetAllWorkItems()
    {
        var workItems = await _service.GetAllWorkItemsAsync();

        Console.WriteLine($"Controller received: {workItems.Count}");  //TMP Code

        return Ok(workItems);
    }
}
