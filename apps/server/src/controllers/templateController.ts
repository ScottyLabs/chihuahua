import type { Readable } from "node:stream";

import { Controller, Get, Path, Produces, Response, Route, SuccessResponse } from "tsoa";

import { openTemplate } from "../lib/templates.ts";
import type { ErrorMessage } from "../middlewares/errorHandler.ts";

@Route("templates")
export class TemplateController extends Controller {
  /**
   * Download a blank PDF template, such as "payment-request" or "w9". The browser fills it in.
   *
   * Templates are blank forms, so anyone may download them: winners do not have accounts.
   */
  @Get("{templateId}")
  @Produces("application/pdf")
  @SuccessResponse(200)
  @Response<ErrorMessage>(404, "Template not found")
  async getTemplate(@Path() templateId: string): Promise<Readable> {
    const stream = await openTemplate(templateId);
    this.setHeader("Content-Type", "application/pdf");
    this.setHeader("Cache-Control", "no-cache");
    return stream;
  }
}
