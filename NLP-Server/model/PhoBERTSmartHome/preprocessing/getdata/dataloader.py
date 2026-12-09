import torch
from torch.nn.utils.rnn import pad_sequence
from torch.utils.data import DataLoader

from model.PhoBERTSmartHome.preprocessing.getdata.dataset import SmartHomeDataset
from model.PhoBERTSmartHome.preprocessing.label_alignment import IGNORE_INDEX

# 1. Gom các sample thành một batch và padding
def add_padding(samples: list[dict], pad_token_id: int) -> dict:

    input_ids = pad_sequence(
        [sample["input_ids"] for sample in samples],
        batch_first=True,
        padding_value=pad_token_id
    )

    attention_mask = pad_sequence(
        [sample["attention_mask"] for sample in samples],
        batch_first=True,
        padding_value=0
    )

    intent_label = torch.stack(
        [sample["intent_label"] for sample in samples]
    )

    tag_labels = pad_sequence(
        [sample["tag_labels"] for sample in samples],
        batch_first=True,
        padding_value=IGNORE_INDEX
    )

    time_labels = pad_sequence(
        [sample["time_labels"] for sample in samples],
        batch_first=True,
        padding_value=IGNORE_INDEX
    )

    return {
        "input_ids": input_ids,
        "attention_mask": attention_mask,
        "intent_label": intent_label,
        "tag_labels": tag_labels,
        "time_labels": time_labels
    }


# 2. Khởi tạo DataLoader
def create_dataloader(dataset: SmartHomeDataset, batch_size: int = 8) -> DataLoader:

    shuffle = dataset.split == "train"

    pad_token_id = dataset.tokenizer.tokenizer.pad_token_id

    return DataLoader(
        dataset=dataset,
        batch_size=batch_size,
        shuffle=shuffle,
        num_workers=0,
        drop_last=False,
        collate_fn=lambda samples: add_padding(
            samples,
            pad_token_id
        )
    )