/* eslint-disable prettier/prettier */
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { EmailService } from './email.service';
import { VcIssuanceService } from './vc-issuance.service';

@Module({
  imports: [ HttpModule ],
  providers: [ EmailService, VcIssuanceService ],
  exports: [ EmailService ],  // if you use it elsewhere
})
export class EmailModule {}
