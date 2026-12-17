import torch
from torch.utils.data import DataLoader
from torch.nn.utils.rnn import pad_sequence


class DataLoaderSmartHome(DataLoader):

    def __init__(self, dataset, batch_size: int, shuffle: bool = True):
        super().__init__(dataset, batch_size=batch_size, shuffle=shuffle, collate_fn=self.collate_batch)

    def collate_batch(self, samples):

        input_ids = []
        attention_mask = []
        intent_label = []
        tag_labels = []
        time_labels = []
        word_ids = []

        # B1. Lấy dữ liệu của từng mẫu trong batch
        for sample in samples:
            input_ids.append(sample["input_ids"])
            attention_mask.append(sample["attention_mask"])
            intent_label.append(sample["intent_label"])
            tag_labels.append(sample["tag_labels"])
            time_labels.append(sample["time_labels"])
            word_ids.append(sample["word_ids"])

        # B2. Padding và gom thành batch
        return {
            "input_ids": pad_sequence(input_ids, batch_first=True, padding_value=1),
            "attention_mask": pad_sequence(attention_mask, batch_first=True, padding_value=0),
            "intent_label": torch.stack(intent_label),
            "tag_labels": pad_sequence(tag_labels, batch_first=True, padding_value=-100),
            "time_labels": pad_sequence(time_labels, batch_first=True, padding_value=-100),
            "word_ids": word_ids
        }