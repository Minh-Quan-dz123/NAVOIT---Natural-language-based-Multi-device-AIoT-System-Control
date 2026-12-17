# sau khi thu được các logits của các head thì ta sẽ tiến hành 
# B1. ví dụ 1 token [2.6, 2.7, -1,2, 0] => lấy ra được index = 1 (vị trí 2.7) tương ứng là B-tag 
# B2. với các tag, schedule thì cần bước ghép lại
# với [token1, token2,...] => thu được danh sách là [0,0,1,-100, 2,0,1,...] 
# thu được ra 
# input{
#         #             "intent_logits": intent_logits,
#         #             "tag_logits": tag_logits,
#         #             "time_logits": time_logits
#         #         }

import torch
import json
from pathlib import Path
from .phobertTokenizerCustom import TokenizedText

# class ghép từ - dùng cho sau khi dự đoán xong
class CombineSubword:
    def __init__(self):
        
        # lấy số lượng các label của từng head
        buildModelPath= Path(__file__).resolve().parents[2]
        labelPath = buildModelPath/"configLabel"/"label_maps.json"

        with open(file=labelPath, mode="r", encoding="utf-8") as f:
            self.label_map_object = json.load(f)

    # 1. hàm trích xuất intent
    # intent_logits = torch.tensor([
    #     [0.2, 1.5, 4.8, -0.7, 2.1, 0.4], cls1
    # ])

    # Sau argmax(dim=-1):
    # tensor([1])

    def getIntentClasses(self, intent_logits: torch.Tensor) -> int:
        return intent_logits.argmax(dim=-1).item()

    # 2. input là [
    # token1, token2, token 3 (mỗi token là vector 3 phần tử)
    #]

    # Sau argmax(dim=-1):
    # tensor([[1, 0, 2],

    # Sau tolist():
    # [1, 0, 2]
    def getTagsClasses(self, tag_logits: torch.Tensor)-> list[int]:
        return tag_logits.argmax(dim=-1).squeeze(0).tolist()

    def getScheduleClasses(self, time_logits: torch.Tensor) -> list[int]:
        return time_logits.argmax(dim=-1).squeeze(0).tolist()
    
    # 2=================== lấy nhãn ============= thật ra ko cần thiết lắm
    def getLabelIntent(self, x: int) -> str:
        return self.label_map_object["id2intent"][str(x)]
    
    def getLabelTag(self, x: int) -> str:
        return self.label_map_object["id2tag"][str(x)]

    def getLabelTime(self, x: int) -> str:
        return self.label_map_object["id2time"][str(x)]

    # 3. với intent thì xong rồi, dùng getLabelIntent là được, chủ yếu là tag và schedule
    # input: 1 câu sau khi đến bước lấy ra được các id của label
    # ví dụ câu     [bật, điện, phòng khách, và, phòng, con gái] (0,1,2,3,4,5)
    #               [s,  bật, điện, phòng__@@, kh, ách, và, phòng, con_@@, gái, /s] - tokens
    # trước đó có   [none, 0,    1,    2,       2,  2,   3,    4,    5,     5,   None] - word_ids
    #label id=class [-,    0,    0,    1,       -,  -,   0,    1,    2,     -,   -] "-" nghĩa là không quan tâm

    # thuật toán: duyêt: ->   ->    [(2,1)]    ->   ->  ->  [(2,1),(4,1)] -> [(2,1) (4,1) (5,2)]
    # duyệt tiếp => [2, (4,5)] => lấy ra được [phòng khách, phòng con gái]
    # hàm chỉ nhận từng câu 1
    # đầu ra là [phòng khách, phòng con gái]

    # TokenizedText(
    #     segmentedText=SegmentText(
    #         original_text="Bật điện phòng khách và phòng con gái",
    #         segmented_text="Bật điện phòng_khách và phòng con_gái",
    #         list_segmented_word=[
    #             SegmentWord(index=0, value="Bật",         start=0,  end=3),
    #             SegmentWord(index=1, value="điện",        start=4,  end=8),
    #             SegmentWord(index=2, value="phòng_khách", start=9,  end=20),
    #             SegmentWord(index=3, value="và",          start=21, end=23),
    #             SegmentWord(index=4, value="phòng",       start=24, end=29),
    #             SegmentWord(index=5, value="con_gái",     start=30, end=37)
    #         ]
    #     ),

    #     word_ids       = [None,  0,     1,      2,          2,      2,     3,    4,       5,        5,     None],
    #     tokens         = ["<s>", "Bật", "điện", "phòng_@@", "kh@@", "ách", "và", "phòng", "con_@@", "gái", "</s>"],
    #     input_ids      = [0,     1250,  2150,   3200,       450,    680,   85,   120,     350,      700,   2],
    #     attention_mask = [1,     1,     1,      1,          1,      1,     1,    1,       1,        1,     1]
    # )
    def extractTag(self, word_ids: list[int|None], words: list[str], classes_x: list[int|None]):

        
        # [bật, điện, phòng khách, và, phòng, con gái] (0,1,2,3,4,5)
        # #               [s,  bật, điện, phòng__@@, kh, ách, và, phòng, con_@@, gái, /s] - tokens
        # # trước đó có   [none, 0,    1,     2,       2,  2,   3,    4,    5,     5,   None] - word_ids
        # #label id=class [-,    0,    0,     1,       -,  -,   0,    1,    2,     -,   -] "-" nghĩa là không quan tâm
        # thuật toán: duyêt: ->  ->   ->    [(2,1)]    ->    ->  ->  [(2,1),(4,1)] -> [(2,1) (4,1) (5,2)]
        # còn có trường hợp [ đi, ệ, n] , [2,2,2 ] , [0,1,2] => thì phải loại
        # cách giải quyết là chỉ lấy word đầu tiên và dùng map như sau
        result0: dict[int, int  | None] = {} # map
        for i, word_id in enumerate(word_ids):
            if (word_id is not None) and (word_id not in result0):
                result0[word_id] = classes_x[i]  

        # [1:0  2:1 ... 4:1   5:2]

        if(result0 is None) or (len(result0) == 0):
            return {"entitys": [], "entitys_id": []}
        # lọc các phần tử có value = 0
        # result1: [(2,1) (4,1) (5,2)]
        
        result1 = []
        for key, value in result0.items():
            if value in (1, 2):
                result1.append([key, value])
        if len(result1) == 0:
            return {"entitys": [], "entitys_id": []}

        # từ result1: [(2,1) (4,1) (5,2), (7,1), (9,2)]
        # result2 => [(2), (4,5), (7), (9)] => lấy ra được [phòng khách, phòng con gái]
        
        result2 = []
        pt_old = [result1[0][0]] # = [2]
        for i, pt in enumerate(result1[1:], start=1):
            if pt[1] == 1:
                result2.append(pt_old)
                pt_old = [pt[0]]
            if pt[1] == 2:
                if pt[0] == pt_old[-1]+1:
                    pt_old.append(pt[0])
                else:
                    result2.append(pt_old)
                    pt_old = [pt[0]]
        
        result2.append(pt_old)

        # thu được [2, (4,5)]
        # ánh xạ lại thành [phòng_khách, phòng con_gái] => [phòng khách, phòng con gái]
        result3 = []
        for i, group in enumerate(result2):

            word: str = ""
            for index in group:
                w = words[index]
                word = " ".join([word, w])
            word = word.strip().replace("_", " ")
            result3.append(word)

        return {
            "entitys": result3,
            "entitys_id": result2
        }

    def extractTagNoString(self, word_ids: list[int|None], classes_x: list[int|None]):
    
            
            # [bật, điện, phòng khách, và, phòng, con gái] (0,1,2,3,4,5)
            # #               [s,  bật, điện, phòng__@@, kh, ách, và, phòng, con_@@, gái, /s] - tokens
            # # trước đó có   [none, 0,    1,     2,       2,  2,   3,    4,    5,     5,   None] - word_ids
            # #label id=class [-,    0,    0,     1,       -,  -,   0,    1,    2,     -,   -] "-" nghĩa là không quan tâm
            # thuật toán: duyêt: ->  ->   ->    [(2,1)]    ->    ->  ->  [(2,1),(4,1)] -> [(2,1) (4,1) (5,2)]
            # còn có trường hợp [ đi, ệ, n] , [2,2,2 ] , [0,1,2] => thì phải loại
            # cách giải quyết là chỉ lấy word đầu tiên và dùng map như sau
            result0: dict[int, int  | None] = {} # map
            for i, word_id in enumerate(word_ids):
                if (word_id is not None) and (word_id not in result0):
                    result0[word_id] = classes_x[i]  
    
            # [1:0  2:1 ... 4:1   5:2]
    
            if(result0 is None) or (len(result0) == 0):
                return []
            # lọc các phần tử có value = 0
            # result1: [(2,1) (4,1) (5,2)]
            
            result1 = []
            for key, value in result0.items():
                if value in (1, 2):
                    result1.append([key, value])
            if len(result1) == 0:
                return []
    
            # từ result1: [(2,1) (4,1) (5,2), (7,1), (9,2)]
            # result2 => [(2), (4,5), (7), (9)] => lấy ra được [phòng khách, phòng con gái]
            
            result2 = []
            pt_old = [result1[0][0]] # = [2]
            for i, pt in enumerate(result1[1:], start=1):
                if pt[1] == 1:
                    result2.append(pt_old)
                    pt_old = [pt[0]]
                if pt[1] == 2:
                    if pt[0] == pt_old[-1]+1:
                        pt_old.append(pt[0])
                    else:
                        result2.append(pt_old)
                        pt_old = [pt[0]]
            
            result2.append(pt_old)
    
            # thu được [2, (4,5)]
            return result2

    #  TRÍCH XUẤT LỊCH
    #     TokenizedText(
    #     segmentedText=SegmentText(
    #         original_text="Bật đèn sau 10 phút trong 2 giờ",
    #         segmented_text="Bật đèn sau 10 phút trong 2 giờ",
    #         list_segmented_word=[
    #             SegmentWord(index=0, value="Bật",   start=0,  end=3),
    #             SegmentWord(index=1, value="đèn",   start=4,  end=7),
    #             SegmentWord(index=2, value="sau",   start=8,  end=11),
    #             SegmentWord(index=3, value="10",    start=12, end=14),
    #             SegmentWord(index=4, value="phút",  start=15, end=19),
    #             SegmentWord(index=5, value="trong", start=20, end=25),
    #             SegmentWord(index=6, value="2",     start=26, end=27),
    #             SegmentWord(index=7, value="giờ",   start=28, end=31)
    #         ]
    #     ),

    #     word_ids       = [None, 0,     1,     2,     3,    4,      4,    5,       6,   7,     None],
    #     tokens         = ["<s>", "Bật", "đèn", "sau", "10", "ph@@", "út", "trong", "2", "giờ", "</s>"],
    #     input_ids      = [0,     1250,  2150,  85,    100,  3200,   450,  120,     50,  700,   2],
    #     attention_mask = [1,     1,     1,     1,     1,    1,      1,    1,       1,   1,     1]
    # )


    # classes_x = [0, 0, 0, 0, 3, 4, 2, 0, 1, 2, 0]

    # # b1. dùng Map lấy nhãn của Subword đầu tiên
    # result0 = {0:0, 1:0, 2:0, 3:3, 4:4, 5:0, 6:1, 7:2}

    # # b2. Lọc bỏ nhãn O
    # result1 = [(3,3), (4,4), (6,1), (7,2)]

    # # b3. Ghép các Word theo BIO, lưu cả loại Entity
    # result2 = [
    #     [3, [3,4]],
    #     [1, [6,7]]
    # ]

    # # b4. Ánh xạ về văn bản
    # result3 = {
    #     "duration": ["2 giờ"],
    #     "scheduled_delay": ["10 phút"],
    #     "scheduled_start_at": [],
    #     "scheduled_end_at": []
    # }
    def extractTime(self, word_ids: list[int|None], words: list[str], classes_x: list[int|None]):

        # b1.
        result0: dict[int, int  | None] = {} # map
        for i, word_id in enumerate(word_ids):
            if (word_id is not None) and (word_id not in result0):
                result0[word_id] = classes_x[i]  

        # result0 = {0:0, 1:0, 2:0, 3:3, 4:4, 5:0, 6:1, 7:2}
        if(result0 is None) or (len(result0) == 0):
            return {"entitys": [], "entitys_id": []}
        
        # B2. lọc các phần tử có value = 0
        # result1 = [(3,3), (4,4), (6,1), (7,2)]
        result1 = []
        for key, value in result0.items():
            if value in (1, 2, 3,4,5,6,7,8):
                result1.append([key, value])
        if len(result1) == 0:
            return {"entitys": [], "entitys_id": []}

        # # b3. Ghép các Word theo BIO, lưu cả loại Entity
        # ví dụ result1 = [(3,3), (4,4), (5,4), (7,1), (8,2), (10,2), (11,3), (12,2)]
        # result2 = [
        # trước đó là
        #     [(3,3),(4,4),(5,4)], [(7,1),(8,2)], [(10,2)], [(11,3)], [(12,2)]
        # ]
        # điều kiện để thêm 1 phần tử q vào 1 nhóm G là 
        # 1. nếu (phần tử đầu nhóm[1] lẻ) thì (q[1] = phần tử đầu nhóm[1]+1) và (q[0] = phần tử cuối nhóm[0] + 1) 
        # 2. nếu (phần tử đầu nhóm[1] chẵn) thì chỉ cần q[1]=phần tử đầu nhóm[1] và (q[0] = phần tử cuối nhóm[0] + 1) 
        # 
        # còn lại sẽ là tạo 1 nhóm mới
        
        result2 = []
        group_p = [result1[0]] # = [(3,3)]

        for i in range(1, len(result1)):
            q = result1[i]
            if (
            ((group_p[0][1]%2==1) and (q[1] == group_p[0][1]+1) and (q[0] == group_p[-1][0]+1)) 
                or 
            ((group_p[0][1]%2==0) and (q[1] == group_p[0][1]) and (q[0] == group_p[-1][0]+1))) :
                
                group_p.append(q)

            else :
                result2.append(group_p)
                group_p = [q]
        result2.append(group_p )
        # result2 [(3,3),(4,4),(5,4)], [(7,1),(8,2)], [(10,2)], [(11,3)], [(12,2)]


        result22 = [[pt[0] for pt in group] for group in result2]
        # [[3, 4, 5], [7, 8], [10], [11], [12]]

        result3 = []
        for i, group in enumerate(result22):

            word: str = ""
            for index in group:
                w = words[index]
                word = " ".join([word, w])
            word = word.strip().replace("_", " ")
            result3.append(word)

        return {
            "entitys": result3,
            "entitys_id": result2
        }


    def extractTimeNoString(self, word_ids: list[int|None], classes_x: list[int|None]):
    
            # b1.
            result0: dict[int, int  | None] = {} # map
            for i, word_id in enumerate(word_ids):
                if (word_id is not None) and (word_id not in result0):
                    result0[word_id] = classes_x[i]  
    
            # result0 = {0:0, 1:0, 2:0, 3:3, 4:4, 5:0, 6:1, 7:2}
            if(result0 is None) or (len(result0) == 0):
                return []
            
            # B2. lọc các phần tử có value = 0
            # result1 = [(3,3), (4,4), (6,1), (7,2)]
            result1 = []
            for key, value in result0.items():
                if value in (1, 2, 3,4,5,6,7,8):
                    result1.append([key, value])
            if len(result1) == 0:
                return []
    
            # # b3. Ghép các Word theo BIO, lưu cả loại Entity
            # ví dụ result1 = [(3,3), (4,4), (5,4), (7,1), (8,2), (10,2), (11,3), (12,2)]
            # result2 = [
            # trước đó là
            #     [(3,3),(4,4),(5,4)], [(7,1),(8,2)], [(10,2)], [(11,3)], [(12,2)]
            # ]
            # điều kiện để thêm 1 phần tử q vào 1 nhóm G là 
            # 1. nếu (phần tử đầu nhóm[1] lẻ) thì (q[1] = phần tử đầu nhóm[1]+1) và (q[0] = phần tử cuối nhóm[0] + 1) 
            # 2. nếu (phần tử đầu nhóm[1] chẵn) thì chỉ cần q[1]=phần tử đầu nhóm[1] và (q[0] = phần tử cuối nhóm[0] + 1) 
            # 
            # còn lại sẽ là tạo 1 nhóm mới
            
            result2 = []
            group_p = [result1[0]] # = [(3,3)]
    
            for i in range(1, len(result1)):
                q = result1[i]
                if (
                ((group_p[0][1]%2==1) and (q[1] == group_p[0][1]+1) and (q[0] == group_p[-1][0]+1)) 
                    or 
                ((group_p[0][1]%2==0) and (q[1] == group_p[0][1]) and (q[0] == group_p[-1][0]+1))) :
                    
                    group_p.append(q)
    
                else :
                    result2.append(group_p)
                    group_p = [q]
            result2.append(group_p )
            # result2 [(3,3),(4,4),(5,4)], [(7,1),(8,2)], [(10,2)], [(11,3)], [(12,2)]
    
            return result2
            # result22 = [[pt[0] for pt in group] for group in result2]
            # # [[3, 4, 5], [7, 8], [10], [11], [12]]
    
            # return {
            #     "result2": result2,
            #     "result22": result22,
            # }




    
        


   

