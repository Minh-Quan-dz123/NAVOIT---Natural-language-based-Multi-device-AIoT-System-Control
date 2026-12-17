from fastapi import APIRouter, Depends, Request
from .dto.extractTagsDto import ExtractTagsRequestDto, ExtractTagsResponseDto
from server.src.module.verifyInternalKey.verifyKey import verifykey
from .extractTagsService import extract_tags_service

extractTagsRouter = APIRouter(
    prefix="/extract-tags",
    tags=["Tags"],
    dependencies=[Depends(verifykey)] # fastapi tự truyền header vào
)

@extractTagsRouter.post("", response_model=ExtractTagsResponseDto) # response_model là có sẵn, quy định dạng dữ liệu trả về
def extract_tags(dto: ExtractTagsRequestDto, request: Request):
   return extract_tags_service(dto.text, request)
