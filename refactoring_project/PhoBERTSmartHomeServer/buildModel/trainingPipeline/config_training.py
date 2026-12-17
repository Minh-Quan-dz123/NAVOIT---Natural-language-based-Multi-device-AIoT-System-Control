# Run name	Epochs	Batch size	Learning rate	Weight decay
# run_001	20	        8	        0.001	        0.01
# run_002	20	        8	        0.0005	        0.01
# run_003	20	        8	        0.002	        0.01
# run_004	20	        16	        0.001	        0.01
# run_005	20	        32	        0.001	        0.01
# run_006	20	        8	        0.001	        0.001
# thêm run_007 vào
Batch_size =    [8,     8,      8,     16,    32,    8,     4]
Learning_rate = [0.001, 0.0005, 0.002, 0.001, 0.001, 0.001, 0.0005]
Weight_decay =  [0.01,  0.01,   0.01,  0.01,  0.01,  0.001, 0.001]
NUM_RUNS = len(Batch_size)


CONFIG_TRAINING = {
    # 1. model
    "model_name": "vinai/phobert-base-v2",
    "max_length": 256,
    "dropout": 0.1,

    # Training
    "seed": 42,
    "device": "cuda",
    "training_mode": "head_only",
    "epochs": 20
}


if len(Learning_rate) != NUM_RUNS or len(Weight_decay) != NUM_RUNS:
    raise ValueError("Số lượng cấu hình giữa các tham số không khớp")

