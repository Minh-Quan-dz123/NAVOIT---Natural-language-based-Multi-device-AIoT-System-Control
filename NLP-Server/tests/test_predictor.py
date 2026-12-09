import time
import traceback

from server.server.config import (
    INTENT_CHECKPOINT_PATH,
    TAG_CHECKPOINT_PATH,
    TIME_CHECKPOINT_PATH,
    LABEL_MAPS_PATH,
    VNCORENLP_DIR,
)

from server.server.inference.phobert_predictor import (
    PhoBERTPredictor
)


# 1. KHỞI TẠO MODEL
def create_predictor():

    print("Dang khoi tao PhoBERT...")

    start_time = time.perf_counter()

    predictor = PhoBERTPredictor(
        intent_checkpoint_path=INTENT_CHECKPOINT_PATH,
        tag_checkpoint_path=TAG_CHECKPOINT_PATH,
        time_checkpoint_path=TIME_CHECKPOINT_PATH,
        label_maps_path=LABEL_MAPS_PATH,
        vncorenlp_dir=VNCORENLP_DIR
    )

    end_time = time.perf_counter()

    print("Khoi tao model thanh cong!")
    print(
        f"Thoi gian load model: "
        f"{end_time - start_time:.2f} giay"
    )

    return predictor


# 2. PHÂN TÍCH MỘT CÂU LỆNH
def test_sentence(predictor, text):

    # B1. Đo thời gian xử lý
    start_time = time.perf_counter()

    result = predictor.predict(text)

    end_time = time.perf_counter()

    elapsed_ms = (end_time - start_time) * 1000

    # B2. Hiển thị kết quả
    print("\n" + "=" * 60)

    print("Câu lệnh:", result.text)

    # Intent Head
    print("\n1. INTENT:")
    print("   ", result.intent)

    # Device Tag Head
    print("\n2. DEVICE TAGS:")

    if result.deviceTags:

        for tag in result.deviceTags:
            print("   -", tag)

    else:
        print("   Không có Tag")

    # Schedule Head
    print("\n3. SCHEDULE ENTITIES:")

    if result.timeEntities:

        for entity in result.timeEntities:

            print(
                f"   - {entity.type}: {entity.text}"
            )

    else:
        print("   Không có thông tin thời gian")

    # Thời gian xử lý
    print("\n4. PROCESSING TIME:")
    print(f"   {elapsed_ms:.2f} ms")

    print("=" * 60)


# 3. CHƯƠNG TRÌNH CHÍNH
def main():

    predictor = create_predictor()

    print("\nCHUONG TRINH KIEM THU NLP")
    print("Nhap exit de thoat chuong trinh.")

    while True:

        text = input("\nNhap cau lenh: ").strip()

        if text.lower() == "exit":
            break

        if not text:
            print("Câu lệnh không được để trống!")
            continue

        try:

            test_sentence(predictor, text)

        except Exception:

            print("Xảy ra lỗi khi xử lý câu lệnh:")
            traceback.print_exc()


if __name__ == "__main__":
    main()