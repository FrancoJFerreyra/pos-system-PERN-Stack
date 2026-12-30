import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/apiClient";
import type {
  ApiError,
  DomainErrorPayload,
  ListMeta,
  Page,
} from "../types/api";

export interface ResourceCallbacks<T> {
  onListSuccess?: (data: T[]) => void;
  onDetailSuccess?: (data: T) => void;
  onCreateSuccess?: (data: T) => void;
  onUpdateSuccess?: (data: T) => void;
  onRemoveSuccess?: (id: number | string) => void;
  onError?: (error: ApiError) => void;
}

export interface UseResourceOptions<T> extends ResourceCallbacks<T> {
  params?: Record<string, unknown>;
  scope?: string;
}

export type UpdateResourcePayload = { id: number | string } & Record<
  string,
  unknown
>;

interface Envelope<T> {
  data: T;
}

interface ListEnvelope<T> extends Envelope<T[]> {
  meta: ListMeta;
}

const buildKey = (resource: string, scope?: string, suffix?: string | number) =>
  [resource, scope, suffix].filter((part) => part !== undefined && part !== "");

export const useResource = <T>(
  resource: string,
  options?: UseResourceOptions<T>,
) => {
  const queryClient = useQueryClient();

  const params = options?.params ?? {};
  const listKey = buildKey(resource, options?.scope);

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: listKey });

  const isDomainErrorPayload = (
    payload: unknown,
  ): payload is DomainErrorPayload =>
    typeof payload === "object" &&
    payload !== null &&
    "code" in payload &&
    "message" in payload;

  const toApiError = (error: unknown): ApiError => {
    const axiosError = error as {
      response?: { status?: number; data?: unknown };
      message?: string;
    };
    const payload = axiosError.response?.data;

    if (isDomainErrorPayload(payload)) {
      return {
        message: payload.message,
        code: payload.code,
        name: payload.name,
        data: payload.data,
        httpStatus: axiosError.response?.status,
      };
    }

    if (
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload
    ) {
      return {
        message: String((payload as { message: unknown }).message),
        name:
          "name" in payload
            ? String((payload as { name: unknown }).name)
            : undefined,
        httpStatus: axiosError.response?.status,
      };
    }

    return {
      message: axiosError.message ?? "unknown error",
      httpStatus: axiosError.response?.status,
    };
  };

  /** One page of the list: `GET /api/<resource>?page=<n>`. */
  const fetchPage = async (page?: number): Promise<Page<T>> => {
    try {
      const { data } = await apiClient.get<ListEnvelope<T>>(
        `/api/${resource}`,
        { params: { ...params, ...(page && { page }) } },
      );
      options?.onListSuccess?.(data.data);
      return { items: data.data, meta: data.meta };
    } catch (error) {
      const apiError = toApiError(error);
      options?.onError?.(apiError);
      throw apiError;
    }
  };

  /** The first page only; for lists that are known to be short. */
  const useList = (enabled = true): UseQueryResult<Page<T>, ApiError> =>
    useQuery<Page<T>, ApiError>({
      queryKey: listKey,
      queryFn: () => fetchPage(),
      enabled,
      retry: false,
    });

  /** One page; the previous one stays (`isPlaceholderData`) while it loads. */
  const usePage = (page: number): UseQueryResult<Page<T>, ApiError> =>
    useQuery<Page<T>, ApiError>({
      queryKey: [...listKey, "page", page],
      queryFn: () => fetchPage(page),
      placeholderData: keepPreviousData,
      retry: false,
    });

  /** Every page, one more per `fetchNextPage`; `items` joins what was loaded. */
  const useInfiniteList = () => {
    const query = useInfiniteQuery<
      Page<T>,
      ApiError,
      InfiniteData<Page<T>, number>,
      readonly unknown[],
      number
    >({
      queryKey: [...listKey, "pages"],
      initialPageParam: 1,
      queryFn: ({ pageParam }) => fetchPage(pageParam),
      getNextPageParam: ({ meta }) =>
        meta.page < meta.pageCount ? meta.page + 1 : undefined,
      retry: false,
    });
    return { ...query, items: query.data?.pages.flatMap((page) => page.items) };
  };

  /** For a resource that is one object, not a list: `GET /api/<resource>`. */
  const useSingleton = (enabled = true): UseQueryResult<T, ApiError> =>
    useQuery<T, ApiError>({
      queryKey: listKey,
      queryFn: async () => {
        try {
          const { data } = await apiClient.get<Envelope<T>>(
            `/api/${resource}`,
            { params },
          );
          return data.data;
        } catch (error) {
          const apiError = toApiError(error);
          options?.onError?.(apiError);
          throw apiError;
        }
      },
      enabled,
      retry: false,
    });

  const useDetail = (
    id?: number | string,
    enabled = true,
  ): UseQueryResult<T, ApiError> =>
    useQuery<T, ApiError>({
      queryKey: buildKey(resource, options?.scope, id),
      queryFn: async () => {
        try {
          const { data } = await apiClient.get<Envelope<T> | T>(
            `/api/${resource}/${id}`,
            { params },
          );
          const entity = (data as Envelope<T>).data ?? (data as T);
          options?.onDetailSuccess?.(entity);
          return entity;
        } catch (error) {
          const apiError = toApiError(error);
          options?.onError?.(apiError);
          throw apiError;
        }
      },
      enabled: enabled && Boolean(id),
      retry: false,
    });

  const useCreate = (): UseMutationResult<
    T,
    ApiError,
    Record<string, unknown> | FormData
  > =>
    useMutation<T, ApiError, Record<string, unknown> | FormData>({
      mutationFn: async (payload) => {
        const { data } = await apiClient.post<Envelope<T> | T>(
          `/api/${resource}`,
          payload,
          { params },
        );
        return (data as Envelope<T>).data ?? (data as T);
      },
      onSuccess: (data) => {
        options?.onCreateSuccess?.(data);
        invalidateList();
      },
      onError: (error) => options?.onError?.(toApiError(error)),
    });

  const useUpdate = (
    id: number | string,
  ): UseMutationResult<T, ApiError, Record<string, unknown> | FormData> =>
    useMutation<T, ApiError, Record<string, unknown> | FormData>({
      mutationFn: async (payload) => {
        const { data } = await apiClient.put<Envelope<T> | T>(
          `/api/${resource}/${id}`,
          payload,
          { params },
        );
        return (data as Envelope<T>).data ?? (data as T);
      },
      onSuccess: (data) => {
        options?.onUpdateSuccess?.(data);
        invalidateList();
        queryClient.invalidateQueries({
          queryKey: buildKey(resource, options?.scope, id),
        });
      },
      onError: (error) => options?.onError?.(toApiError(error)),
    });

  const useRemove = (): UseMutationResult<
    number | string,
    ApiError,
    number | string
  > =>
    useMutation<number | string, ApiError, number | string>({
      mutationFn: async (id) => {
        await apiClient.delete(`/api/${resource}/${id}`);
        return id;
      },
      onSuccess: (id) => {
        options?.onRemoveSuccess?.(id);
        invalidateList();
      },
      onError: (error) => options?.onError?.(toApiError(error)),
    });

  return {
    useList,
    usePage,
    useInfiniteList,
    useSingleton,
    useDetail,
    useCreate,
    useUpdate,
    useRemove,
    invalidateList,
  };
};
