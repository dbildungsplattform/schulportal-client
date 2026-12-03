/* this is used as a base class for all API based services */
import { AuthApiFactory, AuthApiInterface, CsrfTokenResponse } from '@/api-client/generated/api';
import axios, {
  AxiosError,
  HttpStatusCode,
  type AxiosResponse,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

const axiosApiInstance: AxiosInstance = axios.create({
  baseURL: '/',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  withCredentials: false,
});

axiosApiInstance.interceptors.response.use(
  (res: AxiosResponse) => res,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.response?.status === HttpStatusCode.Unauthorized) {
      window.location.href = `/api/auth/login?redirectUrl=${location.href}`;
    }
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    return Promise.reject(error);
  },
);

export function setCsrfToken(token: string): void {
  axiosApiInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    config.headers['X-CSRF-Token'] = token;
    return config;
  });
}

export default axiosApiInstance;
