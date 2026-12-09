
import unittest

from datetime import datetime
from fastapi import HTTPException

from server.server.schemas import TimeEntity

from server.server.services.schedule_time_parser import (
    VN_TZ,
    parse_seconds,
    parse_datetime,
    parse_schedule_times,
)


class TestScheduleTimeParser(unittest.TestCase):

    # ==============================================
    # 0. CHUẨN BỊ DỮ LIỆU
    # ==============================================

    def setUp(self):

        # Giả định thời gian hiện tại
        self.now = datetime(
            2026, 12, 8,
            16, 0, 0,
            tzinfo=VN_TZ
        )

    # Tạo timestamp mong đợi
    def timestamp(self, day, hour, minute=0):

        value = datetime(
            2026, 12, day,
            hour, minute, 0,
            tzinfo=VN_TZ
        )

        return int(value.timestamp())

    # ==============================================
    # 1. TEST CHUYỂN THỜI LƯỢNG SANG GIÂY
    # ==============================================

    def test_parse_seconds(self):

        cases = [
            ("15 giây", 15),
            ("10 phút", 600),
            ("30 phút", 1800),
            ("2 giờ", 7200),
            ("nửa tiếng", 1800),
            ("mười lăm phút", 900),
            ("một giờ rưỡi", 5400),
            ("1h30", 5400),
            ("1 giờ 20 phút", 4800),
            ("1 giờ 2 phút 3 giây", 3723),
            ("1 ngày", 86400),
            ("1 ngày 2 giờ", 93600),
            ("1 tuần", 604800),
            ("sau 15 giây nữa", 15),
            ("trong 30 phút", 1800),
            ("  MƯỜI   PHÚT  ", 600),
        ]

        for text, expected in cases:

            with self.subTest(text=text):

                result = parse_seconds(text)

                self.assertEqual(result, expected)

                print(
                    f"PASS: {text} -> {result} giây"
                )

    # ==============================================
    # 2. TEST CHUYỂN THỜI ĐIỂM SANG TIMESTAMP
    # ==============================================

    def test_parse_datetime(self):

        cases = [
            ("21h20", 8, 21, 20),
            ("21:20", 8, 21, 20),
            ("9 giờ tối", 8, 21, 0),
            ("tám giờ rưỡi tối", 8, 20, 30),
            ("10 giờ đêm", 8, 22, 0),
            ("7 giờ sáng mai", 9, 7, 0),
            ("ngày mai 07:30", 9, 7, 30),
            ("ngày mai lúc 07:30", 9, 7, 30),
            ("2 giờ chiều mai", 9, 14, 0),
            ("12 giờ đêm mai", 9, 0, 0),
            ("hôm nay lúc 20:15", 8, 20, 15),
        ]

        for text, day, hour, minute in cases:

            with self.subTest(text=text):

                expected = self.timestamp(
                    day, hour, minute
                )

                result = parse_datetime(
                    text,
                    self.now
                )

                self.assertEqual(result, expected)

                readable = datetime.fromtimestamp(
                    result,
                    VN_TZ
                )

                print(
                    f"PASS: {text} -> {readable}"
                )

    # ==============================================
    # 3. TEST CÁC TỔ HỢP LẬP LỊCH
    # ==============================================

    def test_schedule_combinations(self):

        cases = [

            # Case 1: Duration
            (
                "Duration",
                [
                    ("DURATION", "30 phút"),
                ],
                {
                    "duration": 1800,
                }
            ),

            # Case 2: Delay
            (
                "Delay",
                [
                    ("SCHEDULED_DELAY", "10 phút"),
                ],
                {
                    "scheduledDelay": 600,
                }
            ),

            # Case 3: StartAt
            (
                "StartAt",
                [
                    ("SCHEDULED_START_AT", "21h20"),
                ],
                {
                    "scheduledStartAt":
                        self.timestamp(8, 21, 20),
                }
            ),

            # Case 4: EndAt
            (
                "EndAt",
                [
                    ("SCHEDULED_END_AT", "9 giờ tối"),
                ],
                {
                    "scheduledEndAt":
                        self.timestamp(8, 21),
                }
            ),

            # Case 5: Delay + Duration
            (
                "Delay + Duration",
                [
                    ("SCHEDULED_DELAY", "10 phút"),
                    ("DURATION", "30 phút"),
                ],
                {
                    "scheduledDelay": 600,
                    "duration": 1800,
                }
            ),

            # Case 6: StartAt + Duration
            (
                "StartAt + Duration",
                [
                    ("SCHEDULED_START_AT", "21h20"),
                    ("DURATION", "8 giờ"),
                ],
                {
                    "scheduledStartAt":
                        self.timestamp(8, 21, 20),
                    "duration": 28800,
                }
            ),

            # Case 7: Delay + EndAt
            (
                "Delay + EndAt",
                [
                    ("SCHEDULED_DELAY", "10 phút"),
                    ("SCHEDULED_END_AT", "9 giờ tối"),
                ],
                {
                    "scheduledDelay": 600,
                    "scheduledEndAt":
                        self.timestamp(8, 21),
                }
            ),

            # Case 8: StartAt + EndAt qua ngày
            (
                "StartAt + EndAt",
                [
                    ("SCHEDULED_START_AT", "21 giờ"),
                    (
                        "SCHEDULED_END_AT",
                        "6 giờ sáng hôm sau"
                    ),
                ],
                {
                    "scheduledStartAt":
                        self.timestamp(8, 21),
                    "scheduledEndAt":
                        self.timestamp(9, 6),
                }
            ),

            # Case 9: Đảo thứ tự entity
            (
                "EndAt đứng trước StartAt",
                [
                    (
                        "SCHEDULED_END_AT",
                        "6 giờ sáng hôm sau"
                    ),
                    (
                        "SCHEDULED_START_AT",
                        "21 giờ ngày mai"
                    ),
                ],
                {
                    "scheduledStartAt":
                        self.timestamp(9, 21),
                    "scheduledEndAt":
                        self.timestamp(10, 6),
                }
            ),
        ]

        for name, values, expected_values in cases:

            with self.subTest(case=name):

                entities = []

                for entity_type, text in values:

                    entity = TimeEntity(
                        type=entity_type,
                        text=text
                    )

                    entities.append(entity)

                # Cấu trúc đầy đủ mong đợi
                expected = {
                    "scheduledDelay": None,
                    "duration": None,
                    "scheduledStartAt": None,
                    "scheduledEndAt": None,
                }

                expected.update(expected_values)

                result = parse_schedule_times(
                    entities,
                    now=self.now
                )

                self.assertEqual(result, expected)

                print(f"PASS: {name}")
                print(result)

    # ==============================================
    # 4. TEST THỜI LƯỢNG KHÔNG HỢP LỆ
    # ==============================================

    def test_invalid_duration(self):

        cases = [
            "0 phút",
            "-5 phút",
            "0 giây",
            "abc",
            "",
            "10",
            "5 quả táo",
            "2147483648 giây",
        ]

        for text in cases:

            with self.subTest(text=text):

                with self.assertRaises(
                    HTTPException
                ) as error:

                    parse_seconds(text)

                self.assertEqual(
                    error.exception.status_code,
                    422
                )

                print(f"PASS: Từ chối '{text}'")

    # ==============================================
    # 5. TEST THỜI ĐIỂM KHÔNG HỢP LỆ
    # ==============================================

    def test_invalid_datetime(self):

        cases = [
            "25h00",
            "21h75",
            "15 giờ",
            "16h00",
            "25 giờ tối",
            "8 giờ sáng tối",
            "ngày mai hôm nay 21 giờ",
            "abc",
        ]

        for text in cases:

            with self.subTest(text=text):

                with self.assertRaises(
                    HTTPException
                ) as error:

                    parse_datetime(
                        text,
                        self.now
                    )

                self.assertEqual(
                    error.exception.status_code,
                    422
                )

                print(f"PASS: Từ chối '{text}'")

    # ==============================================
    # 6. TEST TỔ HỢP LỊCH KHÔNG HỢP LỆ
    # ==============================================

    def test_invalid_combinations(self):

        cases = [

            (
                "Không có entity",
                []
            ),

            (
                "Delay và StartAt cùng tồn tại",
                [
                    ("SCHEDULED_DELAY", "10 phút"),
                    ("SCHEDULED_START_AT", "21 giờ"),
                ]
            ),

            (
                "Duration và EndAt cùng tồn tại",
                [
                    ("DURATION", "30 phút"),
                    ("SCHEDULED_END_AT", "21 giờ"),
                ]
            ),

            (
                "Duration bị trùng",
                [
                    ("DURATION", "10 phút"),
                    ("DURATION", "30 phút"),
                ]
            ),

            (
                "EndAt trước StartAt",
                [
                    ("SCHEDULED_START_AT", "21 giờ"),
                    ("SCHEDULED_END_AT", "20 giờ"),
                ]
            ),

            (
                "EndAt bằng StartAt",
                [
                    ("SCHEDULED_START_AT", "21 giờ"),
                    ("SCHEDULED_END_AT", "21 giờ"),
                ]
            ),

            (
                "EndAt trước khi hết Delay",
                [
                    ("SCHEDULED_DELAY", "2 giờ"),
                    ("SCHEDULED_END_AT", "17 giờ"),
                ]
            ),
        ]

        for name, values in cases:

            with self.subTest(case=name):

                entities = []

                for entity_type, text in values:

                    entities.append(
                        TimeEntity(
                            type=entity_type,
                            text=text
                        )
                    )

                with self.assertRaises(
                    HTTPException
                ) as error:

                    parse_schedule_times(
                        entities,
                        now=self.now
                    )

                self.assertEqual(
                    error.exception.status_code,
                    422
                )

                print(f"PASS: Từ chối {name}")

    # ==============================================
    # 7. TEST KHOẢNG ĐỆM 15 GIÂY
    # ==============================================

    def test_time_buffer(self):

        now = datetime(
            2026, 12, 8,
            16, 0, 45,
            tzinfo=VN_TZ
        )

        # Chỉ cách hiện tại 15 giây -> từ chối
        with self.assertRaises(HTTPException):

            parse_datetime("16h01", now)

        # Cách hiện tại 75 giây -> chấp nhận
        result = parse_datetime("16h02", now)

        expected = self.timestamp(8, 16, 2)

        self.assertEqual(result, expected)


if __name__ == "__main__":

    unittest.main(verbosity=2)
