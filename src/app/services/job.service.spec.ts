import { JobService, JobStatus } from './job.service';

describe('JobService', () => {
  const service = (delayMs: number, statuses: JobStatus['status'][]) => {
    const job = new JobService({} as never);
    let i = 0;
    const spy = spyOn(job, 'getJobStatus').and.callFake(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ status: statuses[Math.min(i++, statuses.length - 1)] } as JobStatus), delayMs),
        ),
    );
    return { job, spy };
  };

  it('ends when each answer takes longer than the interval', async () => {
    const { job, spy } = service(50, ['ACTIVE', 'COMPLETED']);
    expect((await job.waitForJobCompletion('j1', 10)).status).toBe('COMPLETED');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('fails when the job fails', async () => {
    const { job } = service(1, ['FAILED']);
    await expectAsync(job.waitForJobCompletion('j1', 5)).toBeRejectedWithError('Job failed');
  });

  it('stops after the time limit, also without an answer', (done) => {
    const { job } = service(10_000, ['ACTIVE']);
    job.pollJob('j1', 10, 60).subscribe({
      error: (error) => {
        expect(error.message).toContain('longer than expected');
        done();
      },
    });
  });
});
