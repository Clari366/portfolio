# OpenAPI 3.x Contract

This document defines the OpenAPI 3.x contract strategy, standard schemas, and representative endpoint definitions for the Construction Workforce HRM backend. Instead of maintaining a manual 10,000-line YAML file, our architecture leverages NestJS `@nestjs/swagger` to auto-generate the contract at build time. This ensures the specification is always perfectly synchronized with the actual implementation.

This document serves as the guide for backend developers on how to write their controllers and DTOs to generate the correct OpenAPI spec, and it provides a clear picture of what the resulting API looks like for frontend and mobile developers.

---

## 1. OpenAPI Strategy

We generate our OpenAPI documentation directly from the NestJS source code using decorators from `@nestjs/swagger`. 

### 1.1 The Generation Pipeline
1. **Source of Truth**: DTOs (Data Transfer Objects) and Controllers.
2. **Annotation**: Developers apply decorators like `@ApiProperty()`, `@ApiOperation()`, and `@ApiResponse()`.
3. **Build Time Execution**: We run a build step that invokes `SwaggerModule.createDocument()` and writes the output to `openapi.yaml`.
4. **Distribution**: The generated `openapi.yaml` is:
   - Hosted live on the backend at `/api/docs`.
   - Used to generate typed API clients (e.g., Orval for React, OpenAPI Generator for iOS/Android).
   - Imported into Postman for QA testing.

### 1.2 NestJS Swagger Plugin
To reduce boilerplate, we enable the `@nestjs/swagger` CLI plugin in `nest-cli.json`. This automatically infers types and generates `@ApiProperty()` tags for simple fields in DTOs based on their TypeScript types. 

```json
{
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "plugins": [
      {
        "name": "@nestjs/swagger/plugin",
        "options": {
          "classValidatorShim": true,
          "introspectComments": true
        }
      }
    ]
  }
}
```
*Note: Even with the plugin, complex types (Enums, Arrays, Nested Objects) and specific validations still require explicit decorators.*

---

## 2. Global Components

All endpoints must adhere to the standard response envelopes defined in `06_API_ARCHITECTURE.md`. These envelopes are represented as Reusable Components in the OpenAPI spec.

### 2.1 Standard Success Response Schema
Every successful 2xx response must be wrapped in this schema.

```yaml
components:
  schemas:
    SuccessResponse:
      type: object
      required:
        - success
        - data
      properties:
        success:
          type: boolean
          example: true
          description: Always true for 2xx responses.
        data:
          type: object
          description: The actual requested resource or array of resources. Shape depends on the endpoint.
        message:
          type: string
          example: "Operation completed successfully"
          description: Optional human-readable success message.
        meta:
          $ref: '#/components/schemas/PaginationMeta'
```

### 2.2 Standard Error Response Schema
Every failed 4xx or 5xx response must follow this structure.

```yaml
components:
  schemas:
    ErrorResponse:
      type: object
      required:
        - success
        - error
      properties:
        success:
          type: boolean
          example: false
          description: Always false for 4xx and 5xx responses.
        error:
          type: object
          required:
            - code
            - message
          properties:
            code:
              type: string
              example: "VALIDATION_ERROR"
              description: A standardized string error code for programmatic handling.
            message:
              type: string
              example: "Input validation failed"
              description: A human-readable error message.
            details:
              type: array
              items:
                type: object
                properties:
                  field:
                    type: string
                    example: "email"
                  message:
                    type: string
                    example: "Must be a valid email address"
              description: Optional array of field-level validation errors.
```

### 2.3 Pagination Meta Schema

```yaml
components:
  schemas:
    PaginationMeta:
      type: object
      properties:
        pagination:
          type: object
          required:
            - page
            - limit
            - total
            - totalPages
          properties:
            page:
              type: integer
              example: 1
            limit:
              type: integer
              example: 20
            total:
              type: integer
              example: 145
            totalPages:
              type: integer
              example: 8
```

### 2.4 Security Schemes
All secured API routes rely on JSON Web Tokens (JWT). The API uses standard HTTP Bearer authentication.

```yaml
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: Enter JWT access token in the format "Bearer <token>"
```

---

## 3. Representative Path Examples

The following sections provide representative OpenAPI YAML snippets generated for three complex endpoints. These demonstrate how our architectural rules (multi-tenancy, idempotency, server-side validation) manifest in the API contract.

### 3.1 POST /api/v1/attendance/check-in

This endpoint demonstrates idempotency headers, complex nested payload structures, and specific error codes.

```yaml
paths:
  /api/v1/attendance/check-in:
    post:
      summary: Submit a Check-In Event
      description: |
        Records a check-in event for an employee. Event-sourced attendance means this does not directly update a session but appends to an immutable log.
      operationId: submitCheckIn
      tags:
        - Attendance
      security:
        - bearerAuth: []
      parameters:
        - in: header
          name: X-Idempotency-Key
          required: true
          schema:
            type: string
            format: uuid
          description: UUID generated by the client to prevent duplicate check-ins on network failure.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - employeeId
                - siteId
                - timestamp
                - verificationMethod
              properties:
                employeeId:
                  type: string
                  format: uuid
                  example: "a1b2c3d4-e5f6-7a8b-9c0d-1234567890ab"
                siteId:
                  type: string
                  format: uuid
                  example: "9f8e7d6c-5b4a-3f2e-1d0c-ba0987654321"
                timestamp:
                  type: string
                  format: date-time
                  description: The exact time the event occurred on the client device.
                verificationMethod:
                  type: string
                  enum: [FACE_ID, MANUAL_SUPERVISOR, BIOMETRIC_DEVICE]
                gpsCoordinates:
                  type: object
                  properties:
                    lat:
                      type: number
                      format: float
                    lng:
                      type: number
                      format: float
                    accuracy:
                      type: number
                      description: Accuracy in meters
                faceVerificationData:
                  type: object
                  properties:
                    confidenceScore:
                      type: number
                    providerTxId:
                      type: string
      responses:
        '201':
          description: Check-In recorded successfully.
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/SuccessResponse'
                  - type: object
                    properties:
                      data:
                        $ref: '#/components/schemas/AttendanceEvent'
        '400':
          description: Validation Error or GEOFENCE_FAILED
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
              examples:
                geofence:
                  value:
                    success: false
                    error:
                      code: "GEOFENCE_FAILED"
                      message: "Coordinates are 200m outside the site boundary."
        '409':
          description: IDEMPOTENCY_CONFLICT - Request is already processing.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
```

### 3.2 GET /api/v1/attendance/sessions/today

This endpoint demonstrates our pagination meta-structure, implicitly scoped tenant isolation, and filtering capabilities. Notice that `organizationId` is NEVER an input parameter.

```yaml
paths:
  /api/v1/attendance/sessions/today:
    get:
      summary: List Today's Attendance Sessions
      description: |
        Retrieves the calculated attendance sessions for the current day. 
        Data is strictly isolated to the authenticated user's organization context.
      operationId: getTodaySessions
      tags:
        - Attendance
      security:
        - bearerAuth: []
      parameters:
        - in: query
          name: page
          schema:
            type: integer
            default: 1
          description: Page number for pagination
        - in: query
          name: limit
          schema:
            type: integer
            default: 20
            maximum: 100
          description: Number of items per page
        - in: query
          name: siteId
          schema:
            type: string
            format: uuid
          description: Filter sessions by a specific site
        - in: query
          name: status
          schema:
            type: string
            enum: [PRESENT, ABSENT, LATE, HALF_DAY]
      responses:
        '200':
          description: List of today's attendance sessions.
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/SuccessResponse'
                  - type: object
                    properties:
                      data:
                        type: array
                        items:
                          $ref: '#/components/schemas/AttendanceSession'
                      meta:
                        $ref: '#/components/schemas/PaginationMeta'
```

### 3.3 POST /api/v1/payroll/runs/:id/calculate

This endpoint shows an action endpoint representing a long-running, asynchronous operation.

```yaml
paths:
  /api/v1/payroll/runs/{id}/calculate:
    post:
      summary: Trigger Payroll Calculation
      description: |
        Asynchronously calculates payroll for the specified run. 
        Because calculation evaluates compliance rules and attendance data for potentially thousands of workers, it is handled via a BullMQ job.
      operationId: calculatePayrollRun
      tags:
        - Payroll
      security:
        - bearerAuth: []
      parameters:
        - in: path
          name: id
          required: true
          schema:
            type: string
            format: uuid
      responses:
        '202':
          description: Calculation job accepted and queued.
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/SuccessResponse'
                  - type: object
                    properties:
                      data:
                        type: object
                        properties:
                          jobId:
                            type: string
                          status:
                            type: string
                            example: "QUEUED"
        '403':
          description: Run is already locked or finalized.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
```

---

## 4. DTO Validation Decorator Standards

To generate the exact OpenAPI specs defined above, developers must write Data Transfer Objects (DTOs) with strict TypeScript types, `class-validator` decorators, and `@ApiProperty()` decorators.

The `@nestjs/swagger` CLI plugin reduces boilerplate, but explicit decorators are mandatory for Validation, Enums, Dates, Arrays, and Nested Objects.

### 4.1 Enums

Enums must be defined as TypeScript enums, validated with `@IsEnum()`, and exposed to OpenAPI via `@ApiProperty({ enum: MyEnum })`.

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';

export enum VerificationMethod {
  FACE_ID = 'FACE_ID',
  MANUAL_SUPERVISOR = 'MANUAL_SUPERVISOR',
  BIOMETRIC_DEVICE = 'BIOMETRIC_DEVICE'
}

export class CheckInDto {
  @ApiProperty({
    enum: VerificationMethod,
    description: 'The method used to verify the worker identity'
  })
  @IsEnum(VerificationMethod)
  @IsNotEmpty()
  verificationMethod: VerificationMethod;
}
```

### 4.2 Nested Objects and Validation

Nested objects require `@ValidateNested()` and `@Type()` from `class-transformer` to ensure the nested payload is converted to the correct class before validation.

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateNested, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

class GpsCoordinatesDto {
  @ApiProperty({ example: 28.7041 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ example: 77.1025 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @ApiPropertyOptional({ description: 'Accuracy in meters', example: 12.5 })
  @IsOptional()
  @IsNumber()
  accuracy?: number;
}

export class CheckInDto {
  // ... other fields

  @ApiPropertyOptional({ type: () => GpsCoordinatesDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GpsCoordinatesDto)
  gpsCoordinates?: GpsCoordinatesDto;
}
```

### 4.3 Dates and Arrays

Dates coming from JSON are strings. They must be explicitly cast to `Date` objects.
Arrays must define their type for both validation and Swagger.

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsDate, IsArray, IsUUID, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';

export class AssignRosterDto {
  @ApiProperty({ 
    description: 'ISO-8601 Timestamp of the assignment start',
    example: '2026-09-01T00:00:00.000Z'
  })
  @IsDate()
  @Type(() => Date)
  startDate: Date;

  @ApiProperty({
    type: [String],
    description: 'Array of Employee UUIDs'
  })
  @IsArray()
  @IsUUID('4', { each: true })
  @ArrayMinSize(1)
  employeeIds: string[];
}
```

### 4.4 Decorating the Controller

To tie the DTO and standard envelopes together, controllers use `@ApiOperation()` and `@ApiResponse()` (or custom wrappers).

```typescript
import { Controller, Post, Body, Headers, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader, ApiBearerAuth } from '@nestjs/swagger';
import { CheckInDto } from './dto/check-in.dto';
import { IdempotentInterceptor } from '../common/interceptors/idempotent.interceptor';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {

  @Post('check-in')
  @ApiOperation({ 
    summary: 'Submit a Check-In Event',
    description: 'Records a check-in event. Uses event-sourcing.' 
  })
  @ApiHeader({
    name: 'X-Idempotency-Key',
    required: true,
    description: 'UUID generated by the client to prevent duplicates'
  })
  @ApiResponse({ status: 201, description: 'Check-In recorded successfully.' })
  @ApiResponse({ status: 400, description: 'Validation Error or GEOFENCE_FAILED' })
  @ApiResponse({ status: 409, description: 'IDEMPOTENCY_CONFLICT' })
  @UseInterceptors(IdempotentInterceptor) // Custom idempotency logic
  async submitCheckIn(
    @Body() dto: CheckInDto, 
    @Headers('x-idempotency-key') idempotencyKey: string
  ) {
    // Logic goes here
  }
}
```

---

## 5. Advanced OpenAPI Patterns

### 5.1 File Uploads (Multipart/FormData)
For endpoints handling file uploads (e.g., uploading an identification document), explicitly define the multipart format so Swagger UI renders a file selection input.

```typescript
import { ApiConsumes, ApiBody } from '@nestjs/swagger';
import { UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

@Post('upload')
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: {
      file: {
        type: 'string',
        format: 'binary',
      },
    },
  },
})
@UseInterceptors(FileInterceptor('file'))
async uploadFile(@UploadedFile() file: Express.Multer.File) {
  // Handle file
}
```

### 5.2 Dynamic Queries and Pagination
For endpoints using our generic `buildPrismaQuery` logic from `06_API_ARCHITECTURE.md`, use `@ApiQuery` to document standard pagination.

```typescript
import { ApiQuery } from '@nestjs/swagger';

@Get('sessions')
@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
@ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
@ApiQuery({ name: 'siteId', required: false, type: String })
async getSessions(@Query() query: any) {
  // Logic
}
```

By strictly adhering to these DTO validation rules and controller decorators, the backend team ensures the Construction Workforce HRM API contract remains 100% accurate, automatically generating the source of truth for all frontend and mobile integrations.
