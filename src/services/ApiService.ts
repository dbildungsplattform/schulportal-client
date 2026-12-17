/* this is used as a base class for all API based services */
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

let csrfInterceptorId: number | null = null;
let isLoggingOut: boolean = false;

axiosApiInstance.interceptors.response.use(
  (res: AxiosResponse) => res,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.response?.status === HttpStatusCode.Unauthorized && !isLoggingOut) {
      window.location.href = `/api/auth/login?redirectUrl=${location.href}`;
    }
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    return Promise.reject(error);
  },
);

export function setCsrfToken(token: string): void {
  if (csrfInterceptorId !== null) {
    axiosApiInstance.interceptors.request.eject(csrfInterceptorId);
  }
  csrfInterceptorId = axiosApiInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    config.headers['X-CSRF-Token'] = token;
    return config;
  });
}

export function setLoggingOut(loggingOut: boolean): void {
  isLoggingOut = loggingOut;
}

export default axiosApiInstance;
