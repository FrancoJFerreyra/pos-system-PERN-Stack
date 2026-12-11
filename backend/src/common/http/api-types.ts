export type ApiRequestBody<T> = {
  data: T;
};

export type ApiDefaultParams = {
  id: string;
};

export type DateRangeQuery = {
  from?: Date;
  to?: Date;
};

export type ApiRelationQuery = {
  populate: string[];
};
