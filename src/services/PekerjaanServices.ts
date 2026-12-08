import { axiosServices } from "@/services/axios";

interface FetchDataParams {
  page: number;
  rows: number;
  filterInput: string;
}

/**
 * Determine endpoint and jenis_data based on role
 */
const getEndpointByRole = () => {
  const endpoint = "/api/v1/pekerjaan";

  return { endpoint };
};

/**
 * Fetch activities data list
 */
export const fetchPekerjaanData = async (params: FetchDataParams) => {
  const { endpoint } = getEndpointByRole();

  const rawParams = {
    page: params.page,
    per_page: params.rows,
    "filter[nama_pekerjaan]": params.filterInput,
  };

  const cleanParams = Object.fromEntries(
    Object.entries(rawParams).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined,
    ),
  );

  const response = await axiosServices().get(endpoint, {
    params: cleanParams,
  });
  return response.data;
};

export const fetchDetailPekerjaan = async (uuid: string) => {
  const response = await axiosServices().get(`/api/v1/pekerjaan/${uuid}`);
  return response.data;
};
