from fastapi import Request, APIRouter,  Depends
from server.src.module.verifyInternalKey.verifyKey import verifykey
from server.src.model.predictor import ParsedCommand
from .dto.parseCommandDto import ParseCommandRequestDto
from .parseCommandService import parseCommandService

ParseCommandRouter = APIRouter(
    prefix="/parse-command",
    tags=["All"],
        dependencies=[Depends(verifykey)] # fastapi tự truyền header vào
)

@ParseCommandRouter.post("", response_model=ParsedCommand)
def parseCommand(dto: ParseCommandRequestDto, request: Request):
    return parseCommandService(dto.text, request)