export interface ExtractTagsDto
{
    tags: string[];
}


export interface ParseCommandDto
{
    intent: string;
    tags: string[] | null;
    schedule: {
        delay: string|null;
        duration: string|null;
        scheduleStartAt: string|null;
        scheduleEndAt: string|null;
    };
}
