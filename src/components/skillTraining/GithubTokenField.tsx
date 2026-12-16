import { useEffect, useId, useState } from 'react';
import { checkToken } from '../../storage/githubContents';
import { getGithubToken } from '../../storage/githubToken';

interface GithubTokenFieldProps {
  hasToken: boolean;
  setToken: (token: string | null) => void;
}

const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

/**
 * A chave do GitHub deste aparelho (20/11/2026). É o André que a cria e cola:
 * fine-grained, só para o Baverone/tibiavault, com Contents: read and write.
 * 16/12/2026: pergunta-se ao GitHub se a chave vale, ao abrir a página e antes
 * de a guardar — uma chave trocada lá continuava aqui a dizer «tem a chave».
 */
export function GithubTokenField({ hasToken, setToken }: GithubTokenFieldProps) {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(!hasToken);
  const [refused, setRefused] = useState(false);
  const [checking, setChecking] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const id = useId();

  useEffect(() => {
    const token = hasToken ? getGithubToken() : null;
    if (!token) return;
    let cancelled = false;
    void checkToken(token).then((result) => {
      // Se entretanto se colou outra, esta resposta já não interessa.
      if (!cancelled && getGithubToken() === token) setRefused(result === 'refused');
    });
    return () => {
      cancelled = true;
    };
  }, [hasToken]);

  async function save() {
    const value = draft.trim();
    setChecking(true);
    setDraftError(null);
    const result = await checkToken(value);
    setChecking(false);
    if (result === 'refused') {
      setDraftError('O GitHub não aceita esta chave. Confirma que a copiaste inteira, logo depois de a criar ou regenerar.');
      return;
    }
    setToken(value);
    setRefused(false);
    setDraft('');
    setOpen(false);
  }

  if (hasToken && !open && !refused) {
    return (
      <p className="nota skills-token">
        Este aparelho tem a chave do GitHub para gravar.{' '}
        <button type="button" className="btn sm" onClick={() => setOpen(true)}>
          Trocar
        </button>{' '}
        <button type="button" className="btn sm" onClick={() => setToken(null)}>
          Tirar
        </button>
      </p>
    );
  }

  return (
    <div className="skills-token">
      {hasToken && refused && (
        <p className="field-error" role="alert">
          O GitHub já não aceita a chave deste aparelho (foi trocada, apagada ou passou a validade). Cola uma nova aqui em
          baixo.
        </p>
      )}
      <p className="nota">
        Para gravar as leituras, este aparelho precisa de uma chave do GitHub (só uma vez por aparelho). Cria-a em{' '}
        <a href={TOKEN_URL} target="_blank" rel="noreferrer">
          github.com → Fine-grained token
        </a>
        : <b>Repository access</b> → só o <code>Baverone/tibiavault</code>; <b>Permissions</b> → <b>Contents</b>:{' '}
        <i>Read and write</i>. Cola-a aqui; fica só neste browser. Regenerar uma chave no GitHub anula a antiga em todos os
        aparelhos onde a colaste.
      </p>
      <div className="hunt-form__field" style={{ maxWidth: 420 }}>
        <label htmlFor={`${id}-token`}>Chave do GitHub</label>
        <input
          id={`${id}-token`}
          type="password"
          autoComplete="off"
          placeholder="github_pat_…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </div>
      <p>
        <button
          type="button"
          className="btn sm"
          disabled={draft.trim() === '' || checking}
          onClick={() => void save()}
        >
          {checking ? 'A confirmar…' : 'Guardar a chave'}
        </button>
        {hasToken && !refused && (
          <>
            {' '}
            <button type="button" className="btn sm" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </>
        )}
      </p>
      {draftError && (
        <p className="field-error" role="alert">
          {draftError}
        </p>
      )}
    </div>
  );
}
