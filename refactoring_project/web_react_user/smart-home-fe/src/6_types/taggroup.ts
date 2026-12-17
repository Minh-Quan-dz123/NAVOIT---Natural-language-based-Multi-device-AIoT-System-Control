export interface TagGroup
{
    id: number;
    createdAt: string;
    userId: number;
    tags: Tag[];
}

export interface Tag
{
    id: number;
    userId: number;
    value: string;
    createdAt: string;
    taggroupId: number;
}