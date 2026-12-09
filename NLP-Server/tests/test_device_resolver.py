
import unittest

from fastapi import HTTPException

from server.server.services.device_resolver import (
    resolve_device
)


class TestDeviceResolver(unittest.TestCase):

    # 1. TẠO DANH SÁCH DEVICE GIẢ LẬP
    def setUp(self):

        self.devices = [
            {
                "deviceId": 1,
                "deviceName": "Đèn phòng khách",
                "deviceType": "light",
                "tagGroups": [
                    ["đèn", "bóng đèn"],
                    ["phòng khách"]
                ]
            },
            {
                "deviceId": 2,
                "deviceName": "Đèn phòng ngủ",
                "deviceType": "light",
                "tagGroups": [
                    ["đèn", "bóng đèn"],
                    ["phòng ngủ"],
                    ["tầng 2"]
                ]
            },
            {
                "deviceId": 3,
                "deviceName": "Quạt phòng khách",
                "deviceType": "fan",
                "tagGroups": [
                    ["quạt"],
                    ["phòng khách"]
                ]
            }
        ]

    # 2. TEST THUẬT TOÁN TÌM DEVICE
    def test_resolve_device(self):

        cases = [
            (["đèn", "phòng khách"], [1]),

            (["đèn"], [1, 2]),

            (["quạt"], [3]),

            (["đèn", "tầng 99"], [1, 2]),

            (["đèn", "phòng khách", "tầng 99"], [1]),

            (["đèn", "quạt"], [1, 2, 3]),

            (["phòng khách", "tầng 2"], [1, 2, 3]),

            (["bóng đèn", "phòng khách"], [1]),

            (["  ĐÈN  ", "PHÒNG KHÁCH"], [1]),

            (["light"], [1, 2]),

            (["Đèn phòng khách"], [1]),
        ]

        for tags, expected_ids in cases:

            with self.subTest(tags=tags):

                devices = resolve_device(
                    self.devices,
                    tags
                )

                result_ids = []

                for device in devices:

                    result_ids.append(
                        device["deviceId"]
                    )

                self.assertCountEqual(
                    result_ids,
                    expected_ids
                )

                print(
                    f"PASS: {tags} -> {result_ids}"
                )

    # 3. TEST KHÔNG TÌM THẤY DEVICE
    def test_no_matching_device(self):

        with self.assertRaises(HTTPException) as error:

            resolve_device(
                self.devices,
                ["máy bơm"]
            )

        self.assertEqual(
            error.exception.status_code,
            404
        )

        print("PASS: Không tìm thấy Device")

    # 4. TEST DANH SÁCH TAG RỖNG
    def test_empty_tags(self):

        with self.assertRaises(HTTPException) as error:

            resolve_device(
                self.devices,
                []
            )

        self.assertEqual(
            error.exception.status_code,
            422
        )

        print("PASS: Danh sách Tag rỗng")

    # 5. TEST DANH SÁCH DEVICE RỖNG
    def test_empty_devices(self):

        with self.assertRaises(HTTPException) as error:

            resolve_device(
                [],
                ["đèn"]
            )

        self.assertEqual(
            error.exception.status_code,
            404
        )

        print("PASS: Danh sách Device rỗng")


if __name__ == "__main__":

    unittest.main(verbosity=2)
