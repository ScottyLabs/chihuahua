import {
  Body,
  Delete,
  Get,
  Patch,
  Path,
  Post,
  Query,
  Response,
  Route,
  Security,
  SuccessResponse,
} from "tsoa";

import { ADMIN_SCOPE, BEARER_AUTH, OIDC_AUTH } from "../lib/authentication.ts";
import type { ErrorMessage } from "../middlewares/errorHandler.ts";
import { emailService, type SendAllResult, type SendResult } from "../services/emailService.ts";
import {
  type EventPrizes,
  type Prize,
  type PrizeImportResult,
  prizeService,
  type PrizeWithWinners,
} from "../services/prizeService.ts";
import { userService } from "../services/userService.ts";
import { type Winner, winnerService } from "../services/winnerService.ts";

interface AddPrizeRequest {
  name: string;
  /** US dollars, such as "460.29". */
  amount: string;
}

interface UpdatePrizeRequest {
  /** US dollars, such as "460.29". */
  amount: string;
}

interface AddWinnerRequest {
  email: string;
  name?: string;
}

interface SendEmailRequest {
  email: string;
}

interface ImportPrizesRequest {
  /** Contents of a CSV file with the columns "Prize name" and "Prize amount". */
  csv: string;
}

@Route("admin")
export class AdminController {
  @Get("prizes")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  async listPrizes(): Promise<EventPrizes> {
    return prizeService.listPrizes();
  }

  @Post("prizes")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(201)
  @Response<ErrorMessage>(409, "Name already in use")
  @Response<ErrorMessage>(422, "Invalid prize")
  async addPrize(@Body() body: AddPrizeRequest): Promise<Prize> {
    return prizeService.addPrize(body.name, body.amount);
  }

  @Post("prizes/import")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  @Response<ErrorMessage>(422, "Invalid file")
  async importPrizes(@Body() body: ImportPrizesRequest): Promise<PrizeImportResult> {
    return prizeService.importPrizes(body.csv);
  }

  /**
   * @isInt prizeId
   * @minimum prizeId 1
   * @maximum prizeId 2147483647
   */
  @Get("prizes/{prizeId}")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  @Response<ErrorMessage>(404, "Prize not found")
  async getPrize(@Path() prizeId: number): Promise<PrizeWithWinners> {
    return prizeService.getPrize(prizeId);
  }

  /**
   * @isInt prizeId
   * @minimum prizeId 1
   * @maximum prizeId 2147483647
   */
  @Patch("prizes/{prizeId}")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  @Response<ErrorMessage>(404, "Prize not found")
  @Response<ErrorMessage>(422, "Invalid amount")
  async updatePrize(@Path() prizeId: number, @Body() body: UpdatePrizeRequest): Promise<Prize> {
    return prizeService.updateAmount(prizeId, body.amount);
  }

  /**
   * @isInt prizeId
   * @minimum prizeId 1
   * @maximum prizeId 2147483647
   */
  @Delete("prizes/{prizeId}")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(204)
  @Response<ErrorMessage>(404, "Prize not found")
  async deletePrize(@Path() prizeId: number): Promise<void> {
    await prizeService.deletePrize(prizeId);
  }

  /**
   * @isInt prizeId
   * @minimum prizeId 1
   * @maximum prizeId 2147483647
   */
  @Post("prizes/{prizeId}/winners")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(201)
  @Response<ErrorMessage>(404, "Prize not found")
  @Response<ErrorMessage>(409, "Already a winner of this prize")
  @Response<ErrorMessage>(422, "Invalid winner")
  async addWinner(@Path() prizeId: number, @Body() body: AddWinnerRequest): Promise<Winner> {
    return winnerService.addWinner(prizeId, body.email, body.name);
  }

  /**
   * @isInt prizeId
   * @minimum prizeId 1
   * @maximum prizeId 2147483647
   * @isInt winnerId
   * @minimum winnerId 1
   * @maximum winnerId 2147483647
   */
  @Delete("prizes/{prizeId}/winners/{winnerId}")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(204)
  @Response<ErrorMessage>(404, "Winner not found")
  async removeWinner(@Path() prizeId: number, @Path() winnerId: number): Promise<void> {
    await winnerService.removeWinner(prizeId, winnerId);
  }

  @Post("emails/send")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  @Response<ErrorMessage>(404, "Not a winner")
  @Response<ErrorMessage>(503, "Email sending is not set up")
  async sendEmail(@Body() body: SendEmailRequest): Promise<SendResult> {
    return emailService.sendToRecipient(body.email);
  }

  @Post("emails/send-all")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  @Response<ErrorMessage>(503, "Email sending is not set up")
  async sendAllEmails(): Promise<SendAllResult> {
    return emailService.sendToAll();
  }

  @Get("users")
  @Security(OIDC_AUTH, [ADMIN_SCOPE])
  @Security(BEARER_AUTH, [ADMIN_SCOPE])
  @SuccessResponse(200)
  async listUsers(@Query() page?: number, @Query() limit?: number) {
    return userService.listUsers({
      ...(page !== undefined && { page }),
      ...(limit !== undefined && { limit }),
    });
  }
}
