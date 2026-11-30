using KanbanBackend.Controllers;
using Microsoft.AspNetCore.Mvc;

namespace KanbanBackend.Tests.Controllers;

[TestClass]
public sealed class HealthControllerTests
{
    [TestMethod]
    public void Get_ReturnsWelcomeMessage()
    {
        // Arrange
        var controller = new HealthController();

        // Act
        var result = controller.Get();

        // Assert
        var okResult = Assert.IsInstanceOfType<OkObjectResult>(result);
        Assert.AreEqual(200, okResult.StatusCode);
        var message = okResult.Value?.GetType().GetProperty("Message")?.GetValue(okResult.Value);
        Assert.AreEqual("Welcome to the Kanban API!", message);
    }
}
