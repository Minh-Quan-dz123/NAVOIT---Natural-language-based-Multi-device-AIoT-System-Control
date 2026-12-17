from transformers import AutoTokenizer, AutoModel

tokenizer = AutoTokenizer.from_pretrained("vinai/phobert-base-v2", local_files_only=True)
encoder = AutoModel.from_pretrained("vinai/phobert-base-v2", add_pooling_layer=False, local_files_only=True)

tokenizer.save_pretrained("D:/phobert-base-v2")
encoder.save_pretrained("D:/phobert-base-v2")

print("Đã xuất PhoBERT thành công")