import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { firstValueFrom, lastValueFrom, Observable, interval, timer } from 'rxjs';
import { exhaustMap, takeUntil, takeWhile, map } from 'rxjs/operators';

export interface JobStatus {
    id: string;
    status: 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'FAILED' | 'DELAYED';
    progress: number;
    result?: any;
    error?: string;
    createdAt: string;
    finishedAt?: string;
}

/** An AI job can wait in the queue and then take some minutes. */
const JOB_TIMEOUT_MS = 5 * 60 * 1000;

export const GET_JOB_STATUS = gql`
  query GetJobStatus($jobId: String!) {
    jobStatus(jobId: $jobId) {
      id
      status
      progress
      result
      error
      createdAt
      finishedAt
    }
  }
`;

@Injectable({
    providedIn: 'root'
})
export class JobService {
    constructor(private apollo: Apollo) { }

    async getJobStatus(jobId: string): Promise<JobStatus> {
        const result = await firstValueFrom(
            this.apollo.query<{ jobStatus: JobStatus }>({
                query: GET_JOB_STATUS,
                variables: { jobId },
                fetchPolicy: 'network-only'
            })
        );
        return result.data.jobStatus;
    }

    /**
     * Asks for the status until the job ends. exhaustMap waits for a slow answer.
     * switchMap would cancel it at each tick, and the job would never end here.
     */
    pollJob(jobId: string, intervalMs = 2000, timeoutMs = JOB_TIMEOUT_MS): Observable<JobStatus> {
        const timedOut = timer(timeoutMs).pipe(
            map(() => {
                throw new Error('The job takes longer than expected. Look at this page again later.');
            })
        );

        return interval(intervalMs).pipe(
            exhaustMap(() => this.getJobStatus(jobId)),
            takeWhile(status => status.status !== 'COMPLETED' && status.status !== 'FAILED', true),
            takeUntil(timedOut)
        );
    }

    // Helper to wait for job completion as a Promise
    async waitForJobCompletion(jobId: string, intervalMs = 2000): Promise<JobStatus> {
        return lastValueFrom(
            this.pollJob(jobId, intervalMs).pipe(
                map(status => {
                    if (status.status === 'FAILED') {
                        throw new Error(status.error || 'Job failed');
                    }
                    return status;
                })
            )
        );
    }
}
