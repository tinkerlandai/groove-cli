
                                    
const KEY_SHAPE = /^gk_(live|dev)_[A-Za-z0-9_-]{32}$/u;

export function keyEnvOf(value        )                     {
  return KEY_SHAPE.exec(value)?.[1]                      ;
}
