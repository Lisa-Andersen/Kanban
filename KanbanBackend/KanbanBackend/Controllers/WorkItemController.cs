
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
    public async Task<IActionResult> CreateWorkItem(
    [FromBody] WorkItemDto workItemDto)
    {
        try
        {
            int workItemId = await _service.CreateWorkItemAsync(workItemDto);

            return StatusCode(201, new { Id = workItemId });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateWorkItem(
    [FromRoute] int id,
    [FromBody] WorkItemDto workItemDto)
    {
        try
        {
            bool updated = await _service.UpdateWorkItemAsync(id, workItemDto);

            if (!updated)
                return NotFound();

            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpPut("{id}/move")]
    public async Task<IActionResult> MoveWorkItem(
    [FromRoute] int id,
    [FromBody] WorkItemDto workItemDto)
    {
        try
        {
            bool moved = await _service.MoveWorkItemAsync(
                id, workItemDto);

            if (!moved)
                return NotFound();

            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteWorkItem([FromRoute] int id)
    {
        try
        {
            bool deleted = await _service.DeleteWorkItemAsync(id);

            if (!deleted)
                return NotFound();

            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpGet]
    public async Task<ActionResult<List<WorkItemDto>>> GetAllWorkItems()
    {
        var workItems = await _service.GetAllWorkItemsAsync();

        Console.WriteLine($"Controller received: {workItems.Count}");  //TMP Code

        return Ok(workItems);
    }
}
