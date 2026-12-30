// Explicit reader UI catalog. Course text, question titles, answers, and judge feedback are excluded.
const roundingHint = [
  '除非题目考查精度，要求保留几位小数时，正确的精确值或多保留几位的正确近似值也可以。',
  'If the question gives a number of decimal places, a correct exact value or a correct approximation with more decimal places is acceptable unless precision itself is being tested.',
];
export const readerMessages = {
  'reader.expandNode': ['展开节点', 'Expand node'],
  'reader.collapseNode': ['折叠节点', 'Collapse node'],
  'reader.sourceTable': ['表格', 'Table'],
  'code.workbench': ["代码编辑器", "Code editor"],
  'code.programTabs': ["程序标签页", "Program tabs"],
  'code.firstProgram': ["程序", "Program"],
  'code.expandEditor': ['编辑区全屏', 'Maximize editor'],
  'code.restoreEditor': ['恢复布局', 'Restore layout'],
  'code.resetWorkspace': ['重置工作区', 'Reset workspace'],
  'code.confirmWorkspace': ['重置当前工作区？这里的所有程序、文件、标准输入和输出都将清空。此操作无法撤销，其他工作区和答题记录不受影响。', 'Reset this workspace? All its programs, files, input and output will be removed. This cannot be undone. Other workspaces and answers are unaffected.'],
  'code.confirmExercise': ['重置本题工作区？代码和标准输入将恢复初始内容，新增文件和运行结果会被清除。已保存版本和答题记录不受影响。', 'Reset this exercise? Restore the starter code and input and remove added files and output. Saved versions and submissions are unaffected.'],
  'code.upload': ['上传文件', 'Upload file'],
  'code.uploadError': ['请选择可读取的 UTF-8 文本文件。', 'Choose a readable UTF-8 text file.'],
  'code.uploadHint': ['从本地添加 UTF-8 文本文件，随工作区保存', 'Add a local UTF-8 file and save it with the workspace'],
  'code.toggleFiles': ['文件目录', 'File tree'],
  'code.toggleOptions': ['功能选项', 'Editor options'],
  'code.showOptions': ['展开功能选项', 'Show editor options'],
  'code.hideOptions': ['收起功能选项', 'Hide editor options'],
  'code.cloze': ['挖空', 'Cloze'],
  'code.createCloze': ['确定', 'Confirm'],
  'code.cancelCloze': ['取消', 'Cancel'],
  'code.selectCloze': ['可连续选择代码，按 Ctrl+Z 撤销、Ctrl+Y 重做。', 'Select code repeatedly. Ctrl+Z undoes and Ctrl+Y redoes.'],
  'code.clozeCount': ['{blanks} 个空 · {cards} 张卡', '{blanks} blanks · {cards} cards'],
  'code.splitCloze': ['分别制卡', 'Separate cards'],
  'code.mergeCloze': ['合并挖空', 'Merge clozes'],
  'code.clozeCountLimit': ['一次最多挖 20 个空。', 'Select up to 20 blanks at a time.'],
  'code.clozeLimit': ['每个空最多可包含 2,000 个字符。', 'Select at most 2,000 characters per blank.'],
  'code.savingCloze': ['正在保存挖空卡…', 'Saving cloze card…'],
  'code.viewCloze': ['查看卡片', 'View card'],
  'code.clozeTitle': ['补全代码中的空位', 'Fill in the missing code'],
  'code.resizeFiles': ['调整文件树宽度', 'Resize file tree'],
  'code.resizeRuntime': ['调整运行区高度', 'Resize run panel'],
  'code.exerciseProgram': ["编程题程序", "Exercise program"],
  'code.programName': ["为新程序命名", "Name the new program"],
  'code.invalidProgram': ["请输入未使用的程序名，最多 80 个字符。", "Choose a unique program name of up to 80 characters."],
  'code.newProgram': ["新建", "New"],
  'code.fileTabs': ["文件标签页", "File tabs"],
  'code.files': ["工程文件", "Project files"],
  'code.newFile': ["新建文件", "New file"],
  'code.newFolder': ["新建文件夹", "New folder"],
  'code.renameFile': ["重命名", "Rename"],
  'code.deleteFile': ["删除文件", "Delete file"],
  'code.closeFileTab': ["关闭文件标签", "Close file tab"],
  'code.setEntry': ["设为运行入口", "Set as entry point"],
  'code.folderPath': ["文件夹路径", "Folder path"],
  'code.filePath': ["文件路径", "File path"],
  'code.invalidPath': ["路径无效或已被占用，请检查文件名和目录。", "Check the path and whether it is already in use."],
  'code.confirm': ["确定", "Confirm"],
  'code.confirmDelete': ["删除文件 {path}？", "Delete {path}?"],
  'code.diagnostics': ["跳到源码位置", "Go to source location"],
  'code.debugProject': ["跟踪执行", "Trace execution"],
  'code.traceBack': ['上一步', 'Previous step'],
  'code.traceNext': ['下一步', 'Next step'],
  'code.traceLine': ['第 {step}/{total} 步 · {name} 第 {line} 行', 'Step {step}/{total} · {name}, line {line}'],
  'code.traceReturn': ['第 {step}/{total} 步 · {name} 在第 {line} 行返回', 'Step {step}/{total} · {name} returns at line {line}'],
  'code.traceNoVariables': ['此时没有局部变量。', 'There are no local variables at this step.'],
  'code.tracePython': ["逐行跟踪适用于 Python。其他语言可从编译错误和异常堆栈跳转。", "Line tracing is available for Python. Other languages support jumping from diagnostics."],
  'code.chooseRunnableEntry': ["请将支持运行的程序文件设为入口。", "Select a runnable file as the entry point."],
  'code.float': ["悬浮", "Float"],
  'code.dock': ["分栏", "Dock"],
  'code.retry': ["重试", "Retry"],
  'code.loadLatest': ["载入账号版本", "Load account version"],
  'code.downloadDraft': ["下载草稿", "Download draft"],
  'code.loadingWorkspace': ["正在加载工作区…", "Loading the workspace…"],
  'code.chooseExercise': ["选择一道代码题以打开它的代码骨架。", "Choose a coding exercise to open its starter files."],
  'code.workspacePending': ["已保存到本机，正在同步…", "Saved locally. Syncing…"],
  'code.workspaceLocal': ["工作区保存在当前浏览器。", "This workspace is saved in this browser."],
  'code.workspaceSaved': ["工作区已同步。", "Workspace synced."],
  'code.workspaceLocalFailed': ["本机保存失败，可下载草稿。", "Local save failed. You can download your draft."],
  'code.workspaceSaveFailed': ["工作区同步失败，请重试。", "Could not sync the workspace. Try again."],
  'code.workspaceLoadFailed': ["无法加载账号工作区，请重试。", "Could not load the account workspace. Try again."],
  'code.workspaceConflict': ["工作区已在别处更新。可先下载本机草稿，再载入账号版本。", "The workspace changed elsewhere. You can download your draft before loading the account version."],
  'code.sendToWorkbench': ["在编辑器中打开", "Open in editor"],
  'code.exerciseLimits': ["时间限制：{time} 秒 · 内存限制：{memory} MiB", "Time limit: {time} s · Memory limit: {memory} MiB"],
  'code.source': ['{language} 代码', '{language} code'],
  'code.copy': ['复制', 'Copy'],
  'code.copied': ['已复制代码。', 'Code copied.'],
  'code.copyManually': ['已选中源码，可使用复制快捷键。', 'Source selected. Use your copy shortcut.'],
  'code.edit': ['编辑', 'Edit'],
  'code.syntaxError': ['语法错误', 'Syntax error'],
  'code.completions': ['代码补全', 'Code completions'],
  'code.controlCharacter': ['控制字符', 'Control character'],
  'code.editor': ['程序代码', 'Source code'],
  'code.saveVersion': ['保存版本', 'Save version'],
  'code.cancelEdit': ['取消编辑', 'Cancel editing'],
  'code.versions': ['历史版本', 'Version history'],
  'code.original': ['网站原版', 'Original'],
  'code.savedVersion': ['版本 {id} · {date}', 'Version {id} · {date}'],
  'code.moreVersions': ['加载更多', 'Load more'],
  'code.versionSaved': ['代码版本已保存。', 'Code version saved.'],
  'code.loadingVersions': ['正在加载个人代码…', 'Loading saved code…'],
  'code.noSavedCode': ['没有已保存的代码。', 'No saved code yet.'],
  'code.saveUnavailable': ['代码版本未能保存，请重试。', 'Could not save this version. Try again.'],
  'code.versionsUnavailable': ['无法加载个人代码，请重试。', 'Could not load saved code. Try again.'],
  'code.emptySource': ['请先填写代码。', 'Enter code first.'],
  'code.library': ['我的代码', 'My code'],
  'code.librarySignIn': ['登录后可查看你保存的代码。', 'Sign in to view your saved code.'],
  'code.openTopic': ['打开 Topic', 'Open Topic'],
  'code.openPractice': ['打开题目', 'Open exercise'],
  'code.run': ['网页运行', 'Run here'],
  'code.runAgain': ['再次运行', 'Run again'],
  'code.result': ['运行结果', 'Run result'],
  'code.stdout': ['标准输出', 'Standard output'],
  'code.stderr': ['错误输出', 'Standard error'],
  'code.httpRequest': ['HTTP 请求摘要', 'HTTP request summary'],
  'code.httpBody': ['响应正文', 'Response body'],
  'code.httpEmpty': ['（空响应）', '(Empty response)'],
  'code.stdin': ['标准输入（可选）', 'Standard input (optional)'],
  'code.starting': ['正在加载浏览器运行环境…', 'Loading the browser runtime…'],
  'code.compiling': ['正在编译…', 'Compiling…'],
  'code.running': ['正在运行…', 'Running…'],
  'code.preview': ['网页代码预览', 'Web code preview'],
  'latex.current': ['当前编译结果', 'Current output'],
  'latex.target': ['目标公式', 'Target output'],
  'latex.practice': ['练习', 'Practice'],
  'latex.submit': ['提交答案', 'Submit answer'],
  'latex.hint': ['提示', 'Hint'],
  'latex.unknown': ['不知道', 'I don’t know'],
  'latex.correct': ['正确，已记录练习。', 'Correct. Practice recorded.'],
  'latex.incorrect': ['未匹配目标公式，已记录练习。', 'The target formula was not matched. Practice recorded.'],
  'tikz.target': ['目标图形', 'Target picture'],
  'tikz.picture': ['TikZ 编译图形', 'Rendered TikZ picture'],
  'tikz.incorrect': ['未匹配目标图形，已记录练习。', 'The target picture was not matched. Practice recorded.'],
  'output.target': ['目标运行结果', 'Target output'],
  'output.current': ['当前运行结果', 'Current output'],
  'output.incorrect': ['未匹配目标运行结果，已记录练习。', 'The target output was not matched. Practice recorded.'],
  'latex.previewReady': ['已生成公式预览。', 'Formula preview ready.'],
  'code.previewReady': ['已生成 HTML/CSS 预览。', 'HTML/CSS preview ready.'],
  'code.complete': ['运行结束。', 'Run finished.'],
  'code.exit': ['运行结束，退出码 {code}。', 'Run finished with exit code {code}.'],
  'code.stop': ['停止', 'Stop'],
  'code.cancelled': ['已停止。', 'Stopped.'],
  'code.sourceLimit': ['源码超出运行长度限制。', 'The source is too large to run.'],
  'code.outputLimit': ['输出达到显示上限，已停止运行。', 'Output limit reached. Execution stopped.'],
  'code.outputTruncated': ['部分输出超出显示上限。', 'Some output exceeded the display limit.'],
  'code.runnerError': ['编译或运行失败。', 'Compilation or execution failed.'],
  'code.timeout': ['等待时间过长，已停止运行。', 'The run timed out and was stopped.'],
  'code.terminal': ['在本机终端运行', 'Run in local terminal'],
  'code.runnerUnavailable': ['网页运行环境暂时无法加载。', 'The browser runtime could not load.'],
  'code.assetsUnavailable': ['运行组件下载失败，请检查网络后点「再次运行」。', 'A runtime component could not download. Check your connection and select Run again.'],
  'code.javaUnavailable': ['Java 执行节点暂时不可用。', 'The Java execution service is temporarily unavailable.'],
  'code.terminalUnavailable': ['无法连接本机终端。请检查绑定或本机连接权限。', 'Could not reach the local terminal. Check the binding and browser permission.'],
  'code.close': ['关闭', 'Close'],
  'code.terminalSettings': ['终端设置', 'Terminal settings'],
  'code.commandPreview': ['核对要运行的命令', 'Review commands to run'],
  'code.commandPreviewHint': ['请核对从终端示例中识别出的输入。', 'Review the input extracted from the terminal example.'],
  'code.runCommand': ['确认运行', 'Run commands'],
  'code.commandAmbiguous': ['这段示例的命令与输出无法可靠区分。', 'The commands and output in this example cannot be reliably separated.'],
  'code.terminalBindHint': ['启动 Windows 终端连接工具，在这里输入该工具显示的绑定码。', 'Start the Windows terminal companion and enter its pairing code here.'],
  'code.terminalCode': ['本机绑定码', 'Local pairing code'],
  'code.terminalBind': ['绑定电脑', 'Pair computer'],
  'code.terminalUnbind': ['解除浏览器绑定', 'Unpair browser'],
  'code.terminalNew': ['新建并绑定标签页', 'Open and bind a new tab'],
  'code.terminalStarting': ['正在打开终端标签页…', 'Opening a terminal tab…'],
  'code.terminalReady': ['标签页已绑定。后续命令会在此标签页执行。', 'Tab bound. Future commands will run in this tab.'],
  'code.terminalBound': ['电脑已绑定。请选择新建并绑定标签页。', 'Computer paired. Open and bind a terminal tab.'],
  'code.terminalUnbound': ['已解除当前浏览器绑定。', 'This browser is unpaired.'],
  'code.terminalSent': ['已发送到绑定的 {terminal} 标签页。', 'Sent to the bound {terminal} tab.'],
  'code.terminalError.binding': ['本机绑定码无效，或浏览器需要重新绑定。', 'Invalid pairing code or browser binding.'],
  'code.terminalError.session': ['原标签页已关闭或切换。请检查终端设置。', 'The bound tab was closed or changed. Check terminal settings.'],
  'code.terminalError.busy': ['绑定的终端仍在运行上一条命令。', 'The terminal is still running the last command.'],
  'code.terminalError.shell': ['请在终端设置中绑定此命令所需的 Shell。', 'Bind a tab using the required shell in Terminal settings.'],
  'code.terminalError.invalid': ['命令为空或超出长度限制。', 'The command is empty or too long.'],
  'code.terminalError.opening': ['正在绑定新标签页，稍后再运行。', 'Wait for the new terminal tab to connect.'],
  'pageStyle.title': ['页面样式', 'Page style'],
  'pageStyle.general': ['全站样式', 'Site-wide style'],
  'pageStyle.theme': ['颜色主题', 'Color theme'],
  'pageStyle.system': ['跟随系统', 'Follow system'],
  'pageStyle.light': ['浅色', 'Light'],
  'pageStyle.dark': ['深色', 'Dark'],
  'pageStyle.font': ['字体', 'Font'],
  'pageStyle.font.default': ['网站默认', 'Site default'],
  'pageStyle.font.sans': ['无衬线（黑体）', 'Sans serif'],
  'pageStyle.font.serif': ['衬线（宋体）', 'Serif'],
  'pageStyle.size': ['全站字号', 'Site-wide text size'],
  'pageStyle.default': ['普通阅读', 'General reading'],
  'pageStyle.literature': ['文学阅读', 'Literature reading'],
  'pageStyle.hint': ['更改立即生效，并保存在当前浏览器。阅读排版可在下方单独设置。', 'Changes apply immediately and are saved in this browser. Customize reading layouts separately below.'],
  'pageStyle.saved': ['已保存', 'Saved'],
  'pageStyle.saveFailed': ['浏览器未能保存设置。', 'The browser could not save the settings.'],
  'pageStyle.reset': ['恢复默认', 'Restore defaults'],
  'reader.appearance': ['主题设置', 'Reading theme'],
  'reader.appearance.save': ['保存为默认', 'Save as default'],
  'reader.appearance.saved': ['已保存本阅读区的默认主题', 'Default theme saved for this reading area'],
  'reader.appearance.saveFailed': ['浏览器未能保存默认主题。', 'The browser could not save your default theme.'],
  'reader.focusProgress': ['本页阅读进度', 'Reading progress on this page'],
  'reader.enlargeDiagram': ['放大图示', 'Enlarge diagram'],
  'reader.fitDiagram': ['适应宽度', 'Fit to width'],
  'reader.imageFailed': ['图片未能加载', 'Image could not load'],
  'reader.imageFailedAlt': ['图片未能加载：{alt}', 'Image could not load: {alt}'],
  'reader.appearance.format': ['阅读格式', 'Reading layout'],
  'reader.appearance.scroll': ['横书滚动', 'Scrolling'],
  'reader.appearance.pages': ['横书分页', 'Paginated'],
  'reader.appearance.vertical': ['直书', 'Vertical'],
  'reader.appearance.spread': ['每屏页数', 'Pages per spread'],
  'reader.appearance.auto': ['自动', 'Automatic'],
  'reader.appearance.single': ['单页', 'One'],
  'reader.appearance.double': ['双页', 'Two'],
  'reader.appearance.fastread': ['英文词首加粗', 'English word anchors'],
  'reader.appearance.off': ['关闭', 'Off'],
  'reader.appearance.on': ['开启', 'On'],
  'reader.appearance.speed': ['朗读语速', 'Narration speed'],
  'reader.appearance.theme': ['底色', 'Background'],
  'reader.appearance.paper': ['暖纸', 'Paper'],
  'reader.appearance.white': ['浅白', 'White'],
  'reader.appearance.size': ['字号', 'Text size'],
  'reader.appearance.small': ['小', 'Small'],
  'reader.appearance.medium': ['中', 'Medium'],
  'reader.appearance.large': ['大', 'Large'],
  'reader.appearance.measure': ['正文宽度', 'Text width'],
  'reader.appearance.narrow': ['窄', 'Narrow'],
  'reader.appearance.standard': ['标准', 'Standard'],
  'reader.appearance.wide': ['宽', 'Wide'],
  'reader.appearance.wider': ['更宽', 'Wider'],
  'reader.appearance.widest': ['最宽', 'Widest'],
  'focus.enter': ['专注模式', 'Focus Mode'],
  'focus.extreme': ['极度专注', 'Extreme focus'],
  'focus.extremeHint': ['保存后，在课程或学习页点击「专注模式」才会启用。学完 Topic 后自动进入下一项。复习作答后会显示答案，点「下一页」继续。点击「退出专注模式」即可恢复普通布局。此选项保存在当前浏览器。', 'After saving, select Focus Mode on a course or study page to activate Extreme focus. Finishing a Topic opens the next task automatically. In a review, read the answer and select Next Page to continue. Select Exit Focus Mode to return to the regular layout. Saved in this browser.'],
  'focus.finding': ['正在打开下一项…', 'Opening the next task…'],
  'focus.noNext': ['学习已完成，当前范围内暂无可继续的任务。', 'Learning complete. No further tasks are available here.'],
  'focus.lookupFailed': ['进度已保存，未能读取下一项。', 'Progress saved. Could not load the next task.'],
  'focus.exit': ['退出专注模式', 'Exit Focus Mode'],
  'focus.answerShortcut': ['Alt + A 聚焦答题框（Mac：Option + A）', 'Alt + A focuses the answer editor (Mac: Option + A)'],
  'focus.fullscreen': ['进入全屏', 'Enter fullscreen'],
  'focus.exitFullscreen': ['退出全屏', 'Exit fullscreen'],
  'focus.exitFullscreenFailed': ['未能退出全屏，请按 Esc。', 'Could not exit fullscreen. Press Esc.'],
  'focus.fullscreenFailed': ['未能进入全屏，可再次点击进入。', 'Fullscreen did not start. Select Enter fullscreen to retry.'],
  'reader.returnHome': ['返回主页', 'Back to home'],
  'reader.completeLearning': ['完成学习', 'Complete learning'],
  'reader.markIncomplete': ['标记未完成', 'Mark incomplete'],
  'reader.completionConfirmation': ['待确认完成', 'Awaiting completion'],
  'reader.completionPending': ['已到达 Topic 末页', 'You have reached the end of this Topic'],
  'focus.next': ['下一个 Topic', 'Next Topic'],
  'focus.pauseTopic': ['在专注模式中暂停此 Topic', 'Pause this Topic in Focus Mode'],
  'focus.resumeTopic': ['在专注模式中恢复此 Topic', 'Resume this Topic in Focus Mode'],
  'focus.savePauseFailed': ['未能保存，请允许浏览器存储后重试。', 'Could not save. Allow browser storage and try again.'],
  'focus.retry': ['重试查找下一个 Topic', 'Retry finding the next Topic'],
  'evidence.blocked': ['需要先完成', 'Prerequisites to complete'],
  'evidence.partial': ['部分检查项已解锁', 'Some checks are unlocked'],
  'evidence.ready': ['先修已满足，可以作答', 'Prerequisites met. You can answer.'],
  'evidence.restricted': ['此先修内容不在当前账号的访问范围内。', 'This prerequisite is outside your account’s access.'],
  'evidence.missing': ['尚缺初学证据', 'Initial learning evidence is missing.'],
  'evidence.failed': ['独立检查尚待通过', 'An independent check still needs to pass.'],
  'evidence.required': ['须完成规定强度的检查', 'A check at the required level is still needed.'],
  'evidence.reviewDue': ['正式复习已到期', 'A scheduled review is due.'],
  'evidence.reviewFailed': ['最近一次正式复习需要重做', 'Retry the most recent scheduled review.'],
  'evidence.none': ['暂无', 'None'],
  'evidence.recognition': ['步骤识别', 'Step recognition'],
  'evidence.recall': ['闭卷回忆', 'Unaided recall'],
  'evidence.proof': ['独立推导', 'Independent derivation'],
  'evidence.levels': ['已有证据 · {earned}。检测要求 · {required}', 'Evidence earned · {earned}. Required · {required}'],
  'evidence.level': ['检测要求 · {required}', 'Required · {required}'],
  'evidence.review': ['查看正式复习', 'Open scheduled reviews'],
  'evidence.study': ['打开先修内容', 'Open prerequisite material'],
  'evidence.material': ['先修内容', 'Prerequisite material'],
  'evidence.openTopic': ['进入所属 Topic 学习', 'Study this Topic'],
  'evidence.more': ['其余 {count} 项先修要求', '{count} more prerequisites'],
  'evidence.practiceCard': ['补做这张单点卡', 'Practice this single-point card'],
  'evidence.practiceTitle': ['知识点补练', 'Memory-point practice'],
  'evidence.practiceHint': ['本次作答会更新这个点的学习证据，原有复习排程保留。', 'This practice updates evidence for this point and keeps its review schedule.'],
  'evidence.return': ['返回之前的学习步骤', 'Return to the previous learning step'],
  'evidence.practice': ['等效检查 · {title}', 'Equivalent check · {title}'],
  'evidence.checkBlocked': ['待补先修', 'Prerequisite needed'],
  'reader.startExample': ['点选选项即可开始作答，提交前可修改。', 'Select an option to start answering. You can change it before submitting.'],
  'source.practiceDraft': ['可在此试答。本次作答保存在当前标签页，供自己核对。', 'Try the question here. Your draft stays in this tab for self-checking.'],
  'reader.completeTask': ['完成学习任务', 'Complete learning task'],
  'reader.backToReading': ['返回阅读', 'Back to reading'],
  'reader.readingPracticeProgress': ['学习进度 {progress}%', 'Learning progress {progress}%'],
  'reader.readingPracticeComplete': ['阅读和练习记录已保存，可通过学习记录回看。', 'Your reading and practice are saved. You can revisit them in your learning history.'],
  'reader.sources': ['来源', 'Sources'],
  'reader.viewSource': ['查看来源', 'View source'],
  'reader.sourceLicense': ['许可', 'License'],
  "reader.finishLearning": ["完成学习，返回主页", "Finish learning and return home"],
  'reader.studentOnly': ['该功能仅对学员开放', 'This feature is available only to students'],
  'reader.skipped': ['已跳过，等待补学', 'Skipped; awaiting catch-up learning'],
  'reader.skipDone': ['已跳过当前模块', 'Current module skipped'],
  'reader.roundEnded': ['本轮学习已结束', 'This learning round has ended'],
  'reader.catchUpPending': ['含跳过模块，等待管理员解锁补学。其他已完成模块仍正常安排复习。', 'Skipped modules await administrator unlock for catch-up learning. Completed modules continue their normal reviews.'],
  'reader.cooldown': ['6 小时后可再次学习 · {time}', 'You can study again after 6 hours · {time}'],
  'reader.introductionTask': ['引论', 'Introduction'],
  'reader.introductionUpdate': ['引论更新', 'Updated introduction'],
  'reader.body': ['正文', 'Reading'],
  'reader.updatedNotice': ['阅读内容已更新，请阅读本次内容。原完成记录和课程进度已保留。', 'The reading content has changed. Read the updated content; your original completion and course progress are preserved.'],
  'reader.readingProgress': ['已阅读 {progress}%', '{progress}% read'],
  'reader.browsing': ['正在浏览 Topic 内容', 'Browsing Topic content'],
  'reader.readingComplete': ['阅读记录已保存，可通过学习记录回看引论。', 'Your reading is saved. Use the learning history to revisit this introduction.'],
  'reader.referenceUnavailable': ['目标尚未导入或当前不可访问', 'The target is not yet imported or is currently unavailable'],
  'reader.backlinks': ['反向链接', 'Backlinks'],
  'reader.noBacklinks': ['暂无反向链接', 'No backlinks yet'],
  "question.true": ["正确", "True"],
  "question.false": ["错误", "False"],
  "question.left": ["左侧选项", "Left options"],
  "question.right": ["右侧选项", "Right options"],
  "question.kanaHint": ["可直接提交罗马字、假名或汉字。点选候选可替换当前空格。", "Enter romaji, kana or kanji. Select a candidate to replace the current blank."],
  "question.kanaLive": ["输入时转为假名", "Convert to kana while typing"],
  "question.blank": ["第 {number} 空", "Blank {number}"],
  "question.slot": ["位置 {number}", "Slot {number}"],
  "question.slotLabel": ["{side}，位置 {number}", "{side}, slot {number}"],
  "question.matchHint": ["拖动选项到对应框内，或点选底部选项后点击同侧空位。再次点击选项可取消选中，取消选中后可点击已填框移回选项。", "Drag an option to a slot, or select an option below and click an empty slot on the same side. Click the option again to deselect it. With no option selected, click a filled slot to return the option."],
  "question.exactHint": ["复刻：请填写准确答案，仅忽略空白和允许的格式差异。", "Exact recall: enter the exact answer. Only whitespace and permitted formatting differences are ignored."],
  "question.semanticHint": [`复现：按含义判断，可用自己的话表述。${roundingHint[0]} Ctrl + Enter 提交。`, `Semantic recall: express the meaning in your own words. ${roundingHint[1]} Ctrl + Enter to submit.`],
  "question.completeHint": ["完成所有小项后提交；整题全部正确才计为正确。", "Complete every item before submitting. The question is correct only when every item is correct."],
  "question.choiceHint": ["按选项字母选择答案，按 Ctrl + Enter 提交。", "Press the option letter to select an answer, then Ctrl + Enter to submit."],
  "question.choiceRequired": ["请先选择答案。", "Select an answer first."],
  "question.itemsRequired": ["请先完成所有作答项。", "Complete every answer field first."],
  "reader.judgingHistoryTip": ["。你仍可回看已学内容。", ". You can still revisit completed material."],
  "question.singleChoice": ["单选", "Single choice"],
  "question.multipleChoice": ["多选", "Multiple choice"],
  "question.expectedOption": ["应选", "Expected"],
  "question.selectedOption": ["你的选择", "Your choice"],
  "question.multiStepProgress": ["多步题 · 第 {current} / {total} 步", "Multi step · {current} / {total}"],
  "question.stepPassed": ["本步正确", "Step correct"],
  "question.didRight": ["做对", "Correct"],
  "question.didWrong": ["做错", "Incorrect"],
  "question.stepFailed": ["本步有误，后续各问与完整解答已展开", "Incorrect step. Remaining questions and the full solution are shown."],
  "question.keepOrder": ["保留当前顺序", "Keep this order"],
  "question.submitStep": ["检查本步", "Check this step"],
  "question.moveUp": ["将{side}第 {number} 项上移", "Move {side} item {number} up"],
  "question.moveDown": ["将{side}第 {number} 项下移", "Move {side} item {number} down"],
  "question.moved": ["已移动到位置 {number}", "Moved to slot {number}"],
  "question.orderHint": ["拖动行首手柄调整顺序。", "Drag the handles to reorder the items."],
  "question.orderTreeHint": ["拖动行首手柄。放到另一行中部成为子行，放到上、下边缘在同级插入，向左移出可减少缩进。", "Drag the handles. Drop on a row’s middle to nest, at an edge to reorder, or to its left to outdent."],
  "question.orderGrip": ["拖动第 {number} 行", "Drag row {number}"],
  "question.orderUp": ["第 {number} 行上移", "Move row {number} up"],
  "question.orderDown": ["第 {number} 行下移", "Move row {number} down"],
  "question.orderIn": ["第 {number} 行增加缩进", "Indent row {number}"],
  "question.orderOut": ["第 {number} 行减少缩进", "Outdent row {number}"],
  "question.orderMoved": ["已移至第 {number} 项。", "Moved to position {number}."],
  "question.orderTreeMoved": ["已移至第 {number} 行，缩进 {level} 级。", "Moved to row {number}, indentation level {level}."],
  "correction.report": ["如有 typo，可点击此处报告", "See a typo? Click here to report it"],
  "correction.disable": ["关闭 typo 提交", "Turn off typo reporting"],
  "correction.disableConfirm": ["关闭 typo 提交（可在设置中再打开）", "Turn off typo reporting? You can turn it back on in Settings."],
  "correction.title": ["报告文字错误", "Report a text error"],
  "correction.original": ["原文", "Original text"],
  "correction.preview": ["修改后预览", "Replacement preview"],
  "correction.replacement": ["建议改为（留空表示删除选中文字）", "Suggested replacement (leave empty to delete the selection)"],
  "correction.comment": ["备注（可选）", "Comment (optional)"],
  "catalog.title": ["目录", "Catalog"],
  "catalog.loading": ["正在读取课程…", "Loading courses…"],
  "catalog.empty": ["该学科暂无已发布课程。", "No courses have been published for this subject yet."],
  "catalog.restricted": ["当前账号无权限", "Unavailable for this account"],
  "catalog.selected": ["已选课程", "Selected course"],
  "catalog.draftHint": ["切换课程会保留当前浏览器中的未提交答案。", "Unsubmitted answers are kept in this browser when you switch courses."],
  "catalog.saveUnconfirmed": ["课程选择尚未确认，请重试。", "Course selection was not confirmed. Please try again."],
  "暂时无法连接学习服务。请保留当前页面，稍后重试。": [
    "暂时无法连接学习服务。请保留当前页面，稍后重试。",
    "Unable to reach the learning service. Keep this page open and try again later."
  ],
  "暂时无法确认答案是否提交成功。请等连接恢复后先核对答题记录，避免重复提交。": [
    "暂时无法确认答案是否提交成功。请等连接恢复后先核对答题记录，避免重复提交。",
    "We could not confirm your submission. Once reconnected, check your answer history before submitting again."
  ],
  "服务暂不可用，请稍后重试。": [
    "服务暂不可用，请稍后重试。",
    "The service is temporarily unavailable. Please try again later."
  ],
  "身份或学习页面已更新，请重试。": [
    "登录状态或学习页面已更新，请重试。",
    "Your sign-in status or learning page has changed. Please try again."
  ],
  "服务暂时无法返回学习内容，请稍后重试。": [
    "服务暂时无法返回学习内容，请稍后重试。",
    "Learning content is temporarily unavailable. Please try again later."
  ],
  "身份或学习页面已更新。": [
    "登录状态或学习页面已更新。",
    "Your sign-in status or learning page has changed."
  ],
  "操作未完成，请刷新学习进度后重试。": [
    "操作未完成，请刷新学习进度后重试。",
    "The action could not be completed. Refresh your progress and try again."
  ],
  "等待服务响应超时。已保存的进度不会丢失，请重试。": [
    "等待服务响应超时。已保存的进度不会丢失，请重试。",
    "The service took too long to respond. Your saved progress is safe. Please try again."
  ],
  "服务未提供有效的会话信息。": [
    "暂时无法连接学习服务，请重试。",
    "Unable to connect to the learning service. Please try again."
  ],
  "账号登录已到期，请重新登录。原游客记录仍可使用。": [
    "账号登录已到期，请重新登录。原游客记录仍可使用。",
    "Your login has expired. Sign in again or return to your original guest progress."
  ],
  "账号登录已失效，请重新登录。原游客记录仍可使用。": [
    "账号登录已失效，请重新登录。原游客记录仍可使用。",
    "Your login is no longer valid. Sign in again or return to your original guest progress."
  ],
  "重新登录": [
    "重新登录",
    "Sign in again"
  ],
  "使用原游客身份": [
    "返回原游客模式",
    "Return to your guest session"
  ],
  "账号需要重新登录": [
    "账号需要重新登录",
    "Please sign in again"
  ],
  "数学学习": [
    "数学学习",
    "GraspMemoEdu"
  ],
  "正在读取学习记录…": [
    "正在读取学习记录…",
    "Loading learning history…"
  ],
  "正在读取学习进度": [
    "正在读取学习进度",
    "Loading your progress"
  ],
  "稍等片刻，课程将在这里打开。": [
    "稍等片刻，学习内容将在这里打开。",
    "Your learning content will open here shortly."
  ],
  "未登录": [
    "未登录",
    "Signed out"
  ],
  "游客": [
    "游客",
    "Guest"
  ],
  "学习账号": [
    "学习账号",
    "Learning account"
  ],
  "邀请码登录": [
    "邀请码登录",
    "Sign in with an invitation code"
  ],
  "切换账号": [
    "切换账号",
    "Switch account"
  ],
  "当前使用游客身份。": [
    "当前使用游客身份。",
    "You are using guest mode."
  ],
  "（测试账号）": [
    "（测试账号）",
    " (Test account)"
  ],
  "退出并切回游客": [
    "退出并切回游客",
    "Sign out and return to guest"
  ],
  "该功能需注册账号才能使用": [
    "该功能需注册账号才能使用",
    "An account is required to use this feature."
  ],
  "继续学习": [
    "继续学习",
    "Continue learning"
  ],
  "作答": [
    "作答",
    "answer submission"
  ],
  "回看": [
    "回看",
    "learning history"
  ],
  "暂时终止学习": [
    "暂时终止学习",
    "Pause learning"
  ],
  "此": [
    "此",
    "this"
  ],
  "暂时没有可学习的课程": [
    "暂时没有可学习的课程",
    "No courses available yet"
  ],
  "当前课程尚未开放": [
    "当前课程尚未开放",
    "This course is not available"
  ],
  "请联系管理员，为你的账号开放课程。": [
    "请联系管理员，为你的账号开放课程。",
    "Contact the administrator to enable courses for your account."
  ],
  "当前没有可进入的课程，请稍后再试。": [
    "当前没有可进入的课程，请稍后再试。",
    "No courses are currently available. Please try again later."
  ],
  "暂无学习记录。": [
    "暂无学习记录。",
    "No learning history yet."
  ],
  "当前身份已更新，请重新读取。": [
    "登录状态已变化，请重新加载。",
    "Your sign-in status has changed. Please reload."
  ],
  "标准答案暂时无法填入，可重新勾选或自行作答。": [
    "暂时无法填入参考答案，可重新勾选或自行作答。",
    "The reference answer could not be filled in. Toggle the checkbox again or enter your own answer."
  ],
  "请先选择学习内容。": [
    "请先选择学习内容。",
    "Please choose a lesson first."
  ],
  "课程数据不完整，请重新连接。": [
    "学习内容未能完整加载，请重试。",
    "The learning content could not be fully loaded. Please try again."
  ],
  "此学习记录不属于当前身份，请刷新。": [
    "这份学习记录不属于当前账号或游客，请刷新。",
    "This learning history belongs to another account or guest. Please refresh."
  ],
  "学习进度已更新": [
    "学习进度已更新",
    "Learning progress updated"
  ],
  "答案已提交，正在判题": [
    "答案已提交，正在判题",
    "Answer submitted. Checking…"
  ],
  "学习进度已保存": [
    "学习进度已保存",
    "Learning progress saved"
  ],
  "服务暂不可用": [
    "服务暂不可用",
    "Service temporarily unavailable"
  ],
  "已显示的内容仍可阅读，恢复后会同步已保存的进度。": [
    "已显示的内容仍可阅读，恢复后会同步已保存的进度。",
    "You can still read the loaded content. Saved progress will sync when the service recovers."
  ],
  "重试": [
    "重试",
    "Retry"
  ],
  "等待服务恢复": [
    "等待服务恢复",
    "Waiting for the service"
  ],
  "请稍后重试，已保存的学习进度会为你保留。": [
    "请稍后重试，已保存的学习进度会为你保留。",
    "Please try again later. Your saved progress will be kept."
  ],
  "学习记录将在服务恢复后显示。": [
    "学习记录将在服务恢复后显示。",
    "Your learning history will appear when the service recovers."
  ],
  "已暂时终止学习，等待管理者解锁。": [
    "已暂时终止学习，等待管理员解锁。",
    "Learning paused. Please wait for the administrator to unlock it."
  ],
  "学习进度已在另一个窗口更新，已同步到最新步骤。": [
    "学习进度已在另一个窗口更新，已同步到最新步骤。",
    "Progress was updated in another window. The latest step is now shown."
  ],
  "作答状态已更新，请以当前页面为准。": [
    "作答状态已更新，请以当前页面为准。",
    "Your answer status has changed. Please follow the current page."
  ],
  "判题暂时没有完成，请重试。": [
    "判题暂时没有完成，请重试。",
    "Answer checking could not be completed. Please try again."
  ],
  "判题服务暂时没有完成，当前作答未计错，可以重新提交。": [
    "判题服务暂时没有完成，当前作答未计错，可以重新提交。",
    "Answer checking could not be completed. This was not counted as incorrect. You can submit again."
  ],
  "判题服务暂时不可用，本次未计错。可以重试。": [
    "判题服务暂时不可用，本次未计错。可以重试。",
    "Answer checking is temporarily unavailable. This was not counted as incorrect. Please retry."
  ],
  "回答正确，请阅读反馈后继续。": [
    "回答正确，请阅读反馈后继续。",
    "Correct. Read the feedback, then continue."
  ],
  "本题回答有误，请阅读反馈后继续。": [
    "本题回答有误，请阅读反馈后继续。",
    "Incorrect. Read the feedback, then continue."
  ],
  "未找到刚才的判题记录，已重新读取学习进度。": [
    "未找到刚才的判题记录，已重新读取学习进度。",
    "The recent result could not be found. Your progress has been reloaded."
  ],
  "等待重新连接": [
    "等待重新连接",
    "Waiting to reconnect"
  ],
  "重试刚才的操作": [
    "重试刚才的操作",
    "Retry the action"
  ],
  "关闭提示": [
    "关闭提示",
    "Dismiss"
  ],
  "已暂停": [
    "已暂停",
    "Paused"
  ],
  "学习完成": [
    "学习完成",
    "Completed"
  ],
  "学习中": [
    "学习中",
    "In progress"
  ],
  "检测到状态不佳，已暂停作答": [
    "检测到状态不佳，已暂停作答",
    "Learning paused after repeated difficulties"
  ],
  "已暂时终止学习": [
    "已暂时终止学习",
    "Learning paused"
  ],
  "请等待管理者解锁。已完成模块的评分和学习记录已保留，仍可回看已学内容。": [
    "请等待管理员解锁。已完成模块的评分和学习记录已保留，仍可回看已学内容。",
    "Please wait for the administrator to unlock learning. Completed module scores and history are saved, and you can view previously studied content."
  ],
  "已读": [
    "已读",
    "Read"
  ],
  "阅读中": [
    "阅读中",
    "Reading"
  ],
  "尚未学习": [
    "尚未学习",
    "Not started"
  ],
  "Topic 完成": [
    "主题完成",
    "Topic completed"
  ],
  "已完成": [
    "已完成",
    "Completed"
  ],
  "已学内容可以随时回看。后续内容随学习进度开放。": [
    "已学内容可以随时回看。后续内容随学习进度开放。",
    "Review learned content at any time. New pages unlock as you progress."
  ],
  "学习结果": [
    "学习结果",
    "Learning results"
  ],
  " · 讲解": [
    " · 解析",
    " · Explanation"
  ],
  "当前": [
    "当前",
    "Current"
  ],
  "收起学习记录": [
    "收起学习记录",
    "Collapse learning history"
  ],
  "展开学习记录": [
    "展开学习记录",
    "Expand learning history"
  ],
  "正在回看已学内容": [
    "正在回看已学内容",
    "Viewing previously studied content"
  ],
  "返回当前步骤": [
    "返回当前步骤",
    "Return to current step"
  ],
  "正在同步学习内容": [
    "正在同步学习内容",
    "Syncing lesson content"
  ],
  "历史作答": [
    "历史作答",
    "Past answer"
  ],
  "阅读": [
    "阅读",
    "Read"
  ],
  "查看已提交答案": [
    "查看已提交答案",
    "View submitted answer"
  ],
  "回答正确": [
    "回答正确",
    "Correct"
  ],
  "本题回答有误": [
    "本题回答有误",
    "Incorrect"
  ],
  "Explanation · 解析": [
    "解析",
    "Explanation"
  ],
  "这道题，你已经掌握了吗？": [
    "这道题，你已经掌握了吗？",
    "Have you mastered this problem?"
  ],
  "已掌握，试着作答": [
    "已掌握，试着作答",
    "Yes, try answering"
  ],
  "未掌握，先学习": [
    "未掌握，先学习",
    "Not yet, learn first"
  ],
  "尝试完成": ["尝试完成", "Try the example"],
  "reader.showAnswer": ["展示答案", "Show Answer"],
  "reader.checkAnswer": ["查看答案", "Check Answer"],
  "reader.hideAnswer": ["收起答案", "Hide Answer"],
  "已选择未掌握。点击下一页，开始阅读相关讲解。": [
    "已选择未掌握。点击“继续学习”，阅读相关指导。",
    "You chose to learn first. Select Continue learning to read the guidance."
  ],
  "正在判题，请稍候。你仍可暂时终止学习或回看已学内容。": [
    "正在判题，请稍候。你仍可暂时终止学习或回看已学内容。",
    "Checking your answer. You can still pause learning or review previous content."
  ],
  "正在判题，请稍候。你仍可回看已学内容。": [
    "正在判题，请稍候。你仍可回看已学内容。",
    "Checking your answer. You can still review previous content."
  ],
  "已学内容翻页": [
    "已学内容翻页",
    "Navigate learned pages"
  ],
  "上一页": [
    "上一页",
    "Previous"
  ],
  "下一页": [
    "下一页",
    "Next"
  ],
  "Continue，继续学习": [
    "继续学习",
    "Continue learning"
  ],
  "你的答案": [
    "你的答案",
    "Your answer"
  ],
  "重试判题": [
    "重试判题",
    "Retry checking"
  ],
  "请先填写答案。": [
    "请先填写答案。",
    "Please enter an answer first."
  ],
  "只要描述清楚正确答案的形式即可，表达方式不限，夹杂口语也没关系。Ctrl + Enter 提交。": [
    `只要描述清楚正确答案的形式即可，表达方式不限，夹杂口语也没关系。${roundingHint[0]} Ctrl + Enter 提交。`,
    `Just describe the form of the correct answer clearly, in any wording—even with informal phrases mixed in. ${roundingHint[1]} Press Ctrl + Enter to submit.`
  ],
  "判题未完成，本次未计错": [
    "判题未完成，本次未计错",
    "Checking incomplete; not counted as incorrect"
  ],
  "熟练度": [
    "熟练度",
    "Mastery"
  ],
  "本模块已完成": [
    "本模块已完成",
    "Module completed"
  ],
  "Example 作答正确，已跳过本模块练习。": [
    "例题作答正确，已跳过本模块练习。",
    "You answered the example correctly, so this module’s practice was skipped."
  ],
  "本 Topic 已完成": [
    "本主题已完成",
    "Topic completed"
  ],
  "各模块的学习结果已保存。你可以通过学习记录回看题目与讲解。": [
    "各模块的学习结果已保存。你可以通过学习记录回看题目与讲解。",
    "Results for all modules are saved. Use your learning history to review questions and explanations."
  ],
  "暂时终止整个 Topic 的作答，等待管理者解锁": [
    "暂时终止整个主题的作答，等待管理员解锁",
    "Pause this entire topic until the administrator unlocks it"
  ],
  "退出尚未确认，请重试。": [
    "退出尚未确认，请重试。",
    "Sign-out has not been confirmed. Please try again."
  ],
  "上次判题未完成，可以重试。": [
    "上次判题未完成，可以重试。",
    "Your previous answer check was not completed. You can retry."
  ],
  "上次提交尚未确认，请点击重试。重复提交不会重复计分。": [
    "上次提交尚未确认，请点击重试。重复提交不会重复计分。",
    "Your previous submission has not been confirmed. Select Retry. Retrying will not count it twice."
  ],
  "Submit": [
    "提交",
    "Submit"
  ],
  "Introduction": [
    "引论",
    "Introduction"
  ],
  "Practice": ["练习", "Practice"],
  "reader.practiceNumber": ["练习{number}", "Practice {number}"],
  "Example": [
    "例题",
    "Example"
  ],
  "reader.identityAria": [
    "{action}，当前身份：{name}",
    "{action}. Current user: {name}"
  ],
  "reader.currentAccount": [
    "当前账号：{name}{purpose}",
    "Current account: {name}{purpose}"
  ],
  "reader.featureUnavailable": [
    "管理员尚未开放{feature}功能，请联系管理员。",
    "The administrator has not enabled {feature}. Please contact them."
  ],
  "reader.pageTitle": [
    "{title} · GraspMemoEdu",
    "{title} · GraspMemoEdu"
  ],
  "reader.modulePosition": [
    "模块 {current} / {total}",
    "Module {current} / {total}"
  ],
  "reader.modulesCompleted": [
    "已完成 {completed} / {total} 个模块",
    "{completed} / {total} modules completed"
  ],
  "reader.completedMastery": [
    "已完成 · 熟练度 {score}",
    "Completed · Mastery {score}"
  ],
  "reader.historyAttempt": [
    "历史 · 第 {attempt} 轮",
    "History · Attempt {attempt}"
  ],
  "reader.practicePosition": [
    "当前是 {current}/{total} 道题",
    "Question {current}/{total}"
  ],
  "reader.pageControlTitle": [
    "{label}：{title}",
    "{label}: {title}"
  ],
  "reader.masteryScore": [
    "熟练度 {score}，满分 4",
    "Mastery {score} out of 4"
  ],
  "reader.practiceResult": [
    "已完成 {completed} 道练习，其中 {errors} 道有误。",
    "Completed {completed} practice questions, with {errors} incorrect."
  ],
  'beginner.queueOne': ['本题答错，队列中已添加一道题。', 'This answer was incorrect. One question was added to the queue.'],
  'beginner.queueTwo': ['本题答错，队列中已添加两道题。', 'This answer was incorrect. Two questions were added to the queue.'],
  'beginner.queue': ['本题答错，队列中已添加 {count} 道题。', 'This answer was incorrect. {count} questions were added to the queue.'],
  'beginner.incorrect': ['本题答错。', 'This answer was incorrect.'],
  'beginner.target': ['本轮练习增加 {count} 道题。', 'This round now requires {count} more.'],
  'beginner.paused': ['本轮错误次数已达上限，学习已暂停。', 'This round reached its error limit. Learning has been paused.'],
  'beginner.examplePassed': ['例题答对，本模块已完成。', 'You answered the example correctly and completed this module.'],
  'beginner.moduleCompleted': ['本轮练习已完成。', 'You completed this practice round.'],
  'beginner.topicCompleted': ['本 Topic 已完成。', 'You completed this Topic.'],
  'beginner.reviewCompleted': ['本轮复习已完成。', 'You completed this review round.'],
  'beginner.skipped': ['这个模块已跳过，管理员解锁后可以回来补学。', 'This module is skipped. You can return once an administrator unlocks it.'],
  'beginner.atomicWaiting': ['暂时没有可推送的卡片，页面会在有卡片可练时自动继续。', 'There are no cards available right now. This page will continue when one is ready.'],
  'beginner.atomicNoCards': ['暂时没有可推送的卡片。', 'There are no cards available right now.'],
  'beginner.atomicLearned': ['已掌握新的记忆点，系统已安排首次复习。', 'You mastered a new memory point. Its first review has been scheduled.'],
  'beginner.atomicReview': ['系统已根据本次表现更新记忆点的复习时间。', 'The next review time was updated based on this answer.'],
  'beginner.atomicStopped': ['这些记忆点已停止自动复习。', 'Automatic review has stopped for these memory points.'],
  'beginner.notebook': ['本题已加入错题本，可在错题本中查看。', 'This question was added to your error notebook.'],
  'beginner.trainingScheduled': ['系统已根据本次表现安排这道题的下次复习。', 'The next review for this question was scheduled based on this answer.'],
  'beginner.trainingStopped': ['本题已停止自动复习。', 'Automatic review has stopped for this question.'],
  'beginner.trainingCompleted': ['本题已完成。', 'You completed this question.'],
  'beginner.paperGrading': ['交卷后系统会逐题判定，结果汇总在这份复习中。', 'After submission, each question is graded and the results appear in this review.'],
  'beginner.questionGrading': ['本题已提交，判定后可查看反馈。', 'This answer has been submitted. Feedback will appear after grading.'],
  'beginner.reviewQuestionCompleted': ['本题已完成，结果已计入本轮复习。', 'You completed this question. The result counts toward this review.'],
  'beginner.paperCompleted': ['本份复习已完成，可以查看汇总结果。', 'You completed this review. The summary is ready to view.'],
};
