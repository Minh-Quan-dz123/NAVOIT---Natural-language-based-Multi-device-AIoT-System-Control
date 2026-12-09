using System.Security.Claims;

using DeviceRegistry.Api.DTOs;
using DeviceRegistry.Api.Services;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DeviceRegistry.Api.Controllers;

[ApiController]
[Authorize(Roles = "User,Admin")]
[Route("api/[controller]")]
public class MicrocontrollerController : ControllerBase
{
    private readonly MicrocontrollerService _service;

    public MicrocontrollerController(MicrocontrollerService service)
    {
        _service = service;
    }

    // 0. HELPER LẤY USER ID TỪ JWT
    private int? GetCurrentUserId()
    {
        string? userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(userIdString, out int userId)|| userId <= 0)  return null;
        return userId;
    }

    // 1. Lấy danh sách MCU
    // GET /api/microcontroller
    // Admin: lấy toàn bộ MCU
    // User: chỉ lấy MCU của mình
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        int? userId = GetCurrentUserId();
        if (userId == null) return Unauthorized(new {message = "JWT không hợp lệ."});

        bool isAdmin = User.IsInRole("Admin");
        var result = await _service.GetAllAsync(userId.Value, isAdmin);

        return Ok(result);
    }

    // 2. Lấy thông tin MCU theo ID
    // GET /api/microcontroller/{id}
    // Admin: xem MCU bất kỳ
    // User: chỉ xem MCU của mình
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        int? userId = GetCurrentUserId();
        if (userId == null) return Unauthorized(new {message = "JWT không hợp lệ."});

        bool isAdmin = User.IsInRole("Admin");
        var result = await _service.GetByIdAsync(id, userId.Value, isAdmin );
        if (result == null)  return NotFound(new{message = "Không tìm thấy Microcontroller."});

        return Ok(result);
    }

    // 3. Lấy danh sách Device liên kết với MCU
    // GET /api/microcontroller/{id}/devices
    [HttpGet("{id:int}/devices")]
    public async Task<IActionResult> GetDevices(int id)
    {
        int? userId = GetCurrentUserId();
        if (userId == null) return Unauthorized(new {message = "JWT không hợp lệ."});

        bool isAdmin = User.IsInRole("Admin");
        var result = await _service.GetDevicesAsync(id, userId.Value, isAdmin);
        if (result == null) return NotFound(new { message = "Không tìm thấy Microcontroller."});

        return Ok(result);
    }

    // 4. Admin tạo MCU
    // POST /api/microcontroller
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Create( [FromBody] CreateMicrocontrollerRequestDto request)
    {
        try
        {
            var result = await _service.CreateAsync(request);
            return CreatedAtAction( nameof(GetById), new { id = result.Id },  result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new {message = ex.Message});
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new {message = ex.Message});
        }
    }

    // 5. ADMIN - CẬP NHẬT MCU
    // PATCH /api/microcontroller/{id}
    [HttpPatch("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateMicrocontrollerRequestDto request)
    {
        try
        {
            // Service mới nhận id và request.
            var result = await _service.UpdateAsync(id, request);

            if (result == null)
            {
                return NotFound(new { message = "Không tìm thấy Microcontroller." });
            }
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new {message = ex.Message});  
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new {message = ex.Message});
        }
    }

    // 6. ADMIN - CẤP / CHUYỂN QUYỀN MCU
    // PATCH /api/microcontroller/{id}/owner
    [HttpPatch("{id:int}/owner")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Transfer(int id,[FromBody] TransferMicrocontrollerRequestDto request)
    {
        try
        {
            var result = await _service.TransferAsync(id, request.UserId);
            if (result == null) return NotFound(new{ message = "Không tìm thấy Microcontroller."});
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new {message = ex.Message});  
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new {message = ex.Message});
        }
    }

    // 7. ADMIN - XÓA MCU
    // DELETE /api/microcontroller/{id}
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        try
        {
            // Service mới chỉ nhận id.
            bool deleted = await _service.DeleteAsync(id);
            if (!deleted) return NotFound(new { message = "Không tìm thấy Microcontroller."});

            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });   
        }
    }
}
