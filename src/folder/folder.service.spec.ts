import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FolderService } from './folder.service';
import { DatabaseService } from '../database/database.service';
import { DeckService } from 'src/deck/deck.service';
import { CardService } from 'src/card/card.service';

type FolderRow = { id: string; name: string; parentId: string | null };

const userId = 'user-1';

/**
 * Builds a FolderService whose transaction client serves folders from an in-memory list.
 */
function createService(folders: FolderRow[]) {
  const findFirst = jest.fn(
    ({
      where,
    }: {
      where: {
        id?: string | { not: string };
        name?: string;
        parentId?: string | null;
      };
    }) => {
      const found = folders.find((folder) => {
        if (typeof where.id === 'string' && folder.id !== where.id) {
          return false;
        }
        if (typeof where.id === 'object' && folder.id === where.id.not) {
          return false;
        }
        if (where.name !== undefined && folder.name !== where.name) {
          return false;
        }
        if (
          where.parentId !== undefined &&
          folder.parentId !== where.parentId
        ) {
          return false;
        }
        return true;
      });

      return Promise.resolve(found ?? null);
    },
  );
  const update = jest.fn().mockResolvedValue({});

  const tx = { folder: { findFirst, update } };
  const transaction = jest.fn((callback: (client: typeof tx) => unknown) =>
    callback(tx),
  );
  const databaseService = {
    $transaction: transaction,
  } as unknown as DatabaseService;

  const service = new FolderService(
    databaseService,
    {} as DeckService,
    {} as CardService,
  );

  return { service, update, transaction };
}

describe('FolderService.move', () => {
  const folders: FolderRow[] = [
    { id: 'a', name: 'A', parentId: null },
    { id: 'b', name: 'B', parentId: null },
    { id: 'a-child', name: 'Child', parentId: 'a' },
    { id: 'a-grandchild', name: 'Grandchild', parentId: 'a-child' },
    { id: 'b-same-name', name: 'A', parentId: 'b' },
  ];

  it('should move a folder into another folder', async () => {
    const { service, update } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'a-child', toFolderId: 'b' }),
    ).resolves.toEqual({ message: 'Folder moved successfully' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'a-child' },
      data: { parentId: 'b' },
    });
  });

  it('should run the move in a serializable transaction', async () => {
    const { service, transaction } = createService(folders);

    await service.move(userId, { folderId: 'a-child', toFolderId: 'b' });

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('should not loop forever when the existing tree already has a cycle', async () => {
    const { service, update } = createService([
      ...folders,
      { id: 'x', name: 'X', parentId: 'y' },
      { id: 'y', name: 'Y', parentId: 'x' },
    ]);

    await service.move(userId, { folderId: 'a', toFolderId: 'x' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { parentId: 'x' },
    });
  });

  it('should move a folder to the root when toFolderId is omitted', async () => {
    const { service, update } = createService(folders);

    await service.move(userId, { folderId: 'a-grandchild' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'a-grandchild' },
      data: { parentId: null },
    });
  });

  it('should throw 404 when the folder does not exist', async () => {
    const { service } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'missing', toFolderId: 'b' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('should throw 404 when the target folder does not exist', async () => {
    const { service } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'a', toFolderId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('should throw 400 when moving a folder into itself', async () => {
    const { service, update } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'a', toFolderId: 'a' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('should throw 400 when moving a folder into its descendant', async () => {
    const { service, update } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'a', toFolderId: 'a-grandchild' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('should throw 409 when the target already has a folder with the same name', async () => {
    const { service, update } = createService(folders);

    await expect(
      service.move(userId, { folderId: 'a', toFolderId: 'b' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(update).not.toHaveBeenCalled();
  });
});
