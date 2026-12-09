// Tạo(loại), xem, sửa, xóa user
using DeviceRegistry.Api.DTOs;
using DeviceRegistry.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;


namespace DeviceRegistry.Api.Controllers;

[Authorize(Roles = "User,Admin")]
[ApiController]
[Route("api/[controller]")]
public class UserController : ControllerBase
{
    private readonly UsersService _userService;

    public UserController(UsersService service)
    {
        _userService = service;
    }

    // helper lấy user_id từ JWT đã xác thực
    private int? GetCurrentUserId()
    {
        string? userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if(int.TryParse(userId, out int id)) return id;
        return null;
    }

    // 1. Cập nhật toàn bộ thông tin được phép sửa
    // PUT: /api/user/me
    [HttpPut("me")]
    public async Task<IActionResult> UpdateMyProfile([FromBody] UpdateUserRequestDto request)
    {
        int? userId = GetCurrentUserId();
        if(userId == null) return Unauthorized();
        try
        {
            var result = await _userService.UpdateUserAsync(userId.Value, request);
            if(result == null) return NotFound(new {message = "Không tìm thấy toàn khoản"});
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new {message = ex.Message});
        }
    }
    

    // 2. Xóa User
    // DELETE: /api/user/{id}
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await _userService.DeleteUserAsync(id);

        if (!deleted) return NotFound(new { message = "Không tìm thấy User." });

        return NoContent();
    }

    // 3. xem tài khoản hiện tại
    // GET /api/user/me
    [HttpGet("me")]
    public async Task<IActionResult> GetMyProfile()
    {
        int? userId = GetCurrentUserId();
        if(userId == null) return Unauthorized();

        var result = await _userService.GetUserByIdAsync(userId.Value);

        if(result == null) return NotFound(new {message = "Không tìm thấy tài khoản."});
        return Ok(result);

    }

    // 4. Lấy thông tin một User
    // GET: /api/user/{id}
    [Authorize(Roles = "Admin")]
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var result = await _userService.GetUserByIdAsync(id);

        if (result == null) return NotFound(new { message = "Không tìm thấy User." });

        return Ok(result);
    }


    // 5. lấy danh sách User
    // GET: /api/user
    [Authorize(Roles = "Admin")]
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await _userService.GetAllUsersAsync();
        return Ok(result);
    }

    // 6. Đổi mật khẩu
    // PUT /api/user/me/password
    [HttpPut("me/password")]
    public async Task<IActionResult> ChangeMyPassword([FromBody] ChangePasswordRequestDto request)
    {
        int? userId = GetCurrentUserId();
        if(userId == null) return Unauthorized();

        try
        {
            bool result = await _userService.ChangePasswordAsync(userId.Value, request);

            if(!result) return NotFound(new {message = "Không tìm thấy tài khoản."});
            return NoContent();
        }

        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new {message = ex.Message});
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new{message = ex.Message});
        }

    }
}