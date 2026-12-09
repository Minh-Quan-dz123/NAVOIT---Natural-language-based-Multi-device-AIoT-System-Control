using System.ComponentModel.DataAnnotations;

namespace DeviceRegistry.Api.DTOs;

public class CreateTagRequestDto
{
    // Danh sách Tags cần lưu cho Device.
    [Required]
    [MaxLength(20)]
    public List<string> Tags { get; set; } = null!;

    // null: Giữ nguyên mô tả.
    // "": Xóa mô tả.
    // Chuỗi khác rỗng: Cập nhật mô tả mới.
    [MaxLength(2000)]
    public string? Description { get; set; }
}