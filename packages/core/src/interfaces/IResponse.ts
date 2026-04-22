export type IStatus = "success" | "error";

export interface IError<TData, TMessages = string> {
	status: "error";
	message: TMessages;
	data?: TData;
}

export interface ISuccess<TData, TMessages = string> {
	status: "success";
	message: TMessages;
	data: TData;
}

export type IResponse<TData = undefined, TMessages = string> = IError<TData, TMessages> | ISuccess<TData, TMessages>;
