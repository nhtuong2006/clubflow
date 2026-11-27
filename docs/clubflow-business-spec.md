Đặc tả nghiệp vụ ClubFlow
Tài liệu tham chiếu cho dự án chung · CSC13008 · Lớp 24KTPM1 · Phiên bản 1.1
ClubFlow giúp một câu lạc bộ sinh viên quản lý toàn bộ đợt tuyển thành viên, từ công bố vị trí tuyển đến thông báo kết quả. Khi CV nằm trong biểu mẫu, quyết định sàng lọc nằm trong bảng tính và lịch được chốt qua nhóm chat, ban tuyển dụng khó theo dõi mỗi hồ sơ đang ở đâu và ai phụ trách. ClubFlow liên kết hồ sơ, lịch, đánh giá và kết quả theo từng vị trí ứng tuyển.
1. Phạm vi nghiệp vụ
Phạm vi
Nội dung
Quy trình tuyển thành viên
Quản lý đợt tuyển → nhận hồ sơ → sàng lọc → xếp và xác nhận lịch → đánh giá phỏng vấn → công bố kết quả trong hệ thống.
Giới hạn nghiệp vụ
Một CLB, tối đa một đợt tuyển đang hoạt động cùng lúc, một ngày phỏng vấn mỗi đợt. Mỗi hồ sơ có một vòng sàng lọc CV, tối đa một buổi phỏng vấn với một người phỏng vấn và tối đa một bản đánh giá.


2. Vai trò và quyền truy cập
Vai trò
Công việc và quyền
Khách
Xem thông tin đợt tuyển công khai. Đăng nhập bằng tài khoản được cấp để nộp hồ sơ.
Ban tuyển dụng (Executive)
Cấu hình đợt tuyển, duyệt toàn bộ hồ sơ của đợt, ghi ghi chú nội bộ, phân công người phỏng vấn, nhập lịch rảnh, chọn phòng có sẵn, xác nhận lịch và công bố kết quả.
Ứng viên (Applicant)
Chọn vị trí, nộp hồ sơ, chọn khung giờ rảnh và xem trạng thái, lịch đã xác nhận, kết quả của chính mình theo từng hồ sơ.
Người phỏng vấn (Interviewer)
Cung cấp lịch rảnh cho Ban tuyển dụng, xem lịch đã xác nhận và CV thuộc hồ sơ được giao, gửi đánh giá sau buổi phỏng vấn.


Quy ước dùng chung. Đợt đã công bố được tính là đang hoạt động cho đến khi hoàn tất quy trình. Đợt kết thúc khi đã đóng đơn, duyệt hết hồ sơ và công bố đủ kết quả cho các hồ sơ đi tiếp.
Ranh giới dữ liệu. Ghi chú sàng lọc CV dành riêng cho Ban tuyển dụng. Bản đánh giá phỏng vấn phục vụ người được giao và Ban tuyển dụng. Ứng viên xem trạng thái, lịch và kết quả đã công bố của mình. Các quyền này áp dụng cả khi mở trực tiếp hồ sơ hoặc tệp CV.

3. Tạo đợt tuyển và nhận hồ sơ
3.1 Ban tuyển dụng thiết lập và công bố đợt tuyển
1. Nhập tên đợt, CLB tổ chức, mô tả, thời điểm mở và đóng đơn, hướng dẫn nộp hồ sơ.
2. Tạo các ban và vị trí cần tuyển. Mỗi vị trí thuộc một ban, có tên, chỉ tiêu, mô tả công việc và yêu cầu hoặc kỹ năng cần có.
3. Chuẩn bị các khung phỏng vấn để ứng viên chọn giờ rảnh khi nộp hồ sơ. Các khung thuộc cùng một ngày phỏng vấn sau khi kết thúc nhận đơn.
4. Lưu nháp để tiếp tục cấu hình, Xem trước để kiểm tra nội dung ứng viên sẽ thấy, hoặc Công bố để đưa đợt tuyển lên trang công khai.
Mã
Quy tắc
BR-01
Khi công bố, kiểm tra trường bắt buộc, thời điểm mở trước thời điểm đóng, có ít nhất một vị trí và chỉ tiêu mỗi vị trí là số nguyên dương. Nếu sai, giữ dữ liệu đã nhập và chỉ rõ mục cần sửa.
BR-02
Đợt đã công bố có thể hiển thị trước giờ mở. Chỉ nhận hồ sơ từ thời điểm mở đến trước thời điểm đóng. Bản nháp chỉ dành cho Ban tuyển dụng.
BR-03
Chỉ tiêu là số lượng dự kiến tuyển của vị trí. Dùng chỉ tiêu để lập kế hoạch. Việc tiếp nhận hồ sơ vẫn mở theo thời hạn của đợt.
BR-04
Khi có hồ sơ, giữ nguyên liên kết đến vị trí đã ứng tuyển. Nếu xóa một vị trí sẽ làm mất liên kết hồ sơ, chặn thao tác và giải thích lý do.


3.2 Ứng viên nộp hồ sơ theo vị trí
1. Đăng nhập, mở đợt đang nhận đơn và chọn một vị trí cụ thể.
2. Điền thông tin sinh viên theo mẫu cố định, đính kèm một CV định dạng PDF tối đa 5 MB, viết bài trình bày nguyện vọng (SOP) tối đa 300 từ và chọn giờ rảnh từ các khung CLB cung cấp.
3. Gửi hồ sơ. Hồ sơ hợp lệ được ghi nhận với vị trí và thời điểm nộp, ở trạng thái Chờ duyệt. Nếu dữ liệu sai hoặc đã hết hạn, thông báo nguyên nhân và giữ lại các thông tin hợp lệ đã nhập.
BR-05 · Một hồ sơ cho mỗi vị trí. Khóa nghiệp vụ gồm ứng viên + đợt tuyển + vị trí. Một sinh viên có thể nộp vào nhiều vị trí trong cùng đợt. Mỗi vị trí có hồ sơ và quyết định riêng. Nếu gửi lại cùng vị trí, hệ thống chỉ tới hồ sơ đã có và giữ nguyên số lượng hồ sơ, kể cả khi người dùng bấm gửi lặp.

4. Duyệt hồ sơ
1. Ban tuyển dụng mở danh sách hồ sơ của đợt. Có thể tìm kiếm, lọc theo vị trí hoặc trạng thái và sắp xếp danh sách. Mỗi hồ sơ thể hiện ứng viên, vị trí, thời điểm nộp và trạng thái.
2. Mở chi tiết để xem thông tin sinh viên, SOP, CV và các mốc nộp, duyệt. Ban tuyển dụng có thể ghi chú nội bộ, chọn Qua vòng CV hoặc Loại ở vòng CV.
3. Sau khi lưu quyết định, cập nhật đúng hồ sơ và số liệu tổng hợp.
4. Khi có hồ sơ qua vòng CV, Ban tuyển dụng có thể bắt đầu lập lịch nháp. Điều kiện xác nhận lịch được quy định riêng ở mục 5.
Mã
Quy tắc
BR-06
Tính tổng hồ sơ theo số bản ghi ứng tuyển. Tính tổng ứng viên theo số sinh viên khác nhau. Nếu một người có hai hồ sơ, cộng hai vào tổng hồ sơ và một vào tổng ứng viên.
BR-07
Quyết định sàng lọc chỉ tác động đến hồ sơ được duyệt. Danh sách đưa sang xếp lịch chỉ gồm hồ sơ Qua vòng CV của đúng đợt tuyển.
BR-08
Nhãn Qua vòng CV xác nhận kết quả sàng lọc. Lịch hẹn chỉ có hiệu lực sau khi Ban tuyển dụng xác nhận lịch. Kết quả tuyển cuối cùng được ghi riêng theo hồ sơ.
BR-09
Ban tuyển dụng có thể xuất danh sách hồ sơ theo phạm vi đã lọc và các thông tin được phép xuất. Giữ tệp CV và ghi chú nội bộ trong phạm vi quyền truy cập tương ứng.


Trạng thái dùng trong danh sách duyệt
Tiếng Việt
Nhãn tham chiếu
Ý nghĩa
Chờ duyệt
Pending Review
Hồ sơ đã được nhận và đang chờ quyết định vòng CV.
Qua vòng CV
Shortlisted
Hồ sơ được đưa vào danh sách xếp lịch.
Loại ở vòng CV
Rejected
Hồ sơ kết thúc ở vòng CV và được loại khỏi danh sách xếp lịch.


Trạng thái vòng CV vẫn hữu ích để tra cứu sau phỏng vấn. Lịch hẹn và kết quả cuối có trạng thái riêng. Nếu số liệu hiển thị theo bộ lọc, ghi rõ phạm vi để người xem phân biệt với tổng số của đợt.

5. Xếp và xác nhận lịch phỏng vấn
5.1 Lập lịch nháp
Ban tuyển dụng chọn ngày, khoảng giờ, thời lượng dùng chung 15, 20 hoặc 30 phút, và phòng từ danh sách có sẵn. Ban tuyển dụng phân công người phỏng vấn theo vị trí và nhập thời gian rảnh của họ. Một người có thể phụ trách nhiều vị trí.
1. Hệ thống đề xuất lịch cho các hồ sơ Qua vòng CV dựa trên khung giờ còn trống, người phỏng vấn phụ trách vị trí và phòng còn trống.
2. Hiển thị Đề xuất (Proposed) cho buổi được xếp hợp lệ trong bản nháp. Hiển thị Chưa xếp (Unassigned) cùng lý do nếu thiếu người phụ trách, giờ rảnh chung hoặc phòng. Nếu một phân công đang có lỗi, hiển thị Xung đột (Conflict) và chỉ rõ ràng buộc bị vi phạm.
3. Cho phép gán thủ công, đổi giờ, đổi người hoặc phòng trong bản nháp. Kiểm tra lại lịch sau mỗi thay đổi. Khi tạo lại lịch, hỏi xác nhận trước khi thay thế bản nháp đang có.
Mã
Quy tắc
BR-10
Mỗi hồ sơ có tối đa một buổi phỏng vấn và mỗi buổi có đúng một người phỏng vấn. Buổi nằm trọn trong khung giờ của đợt, đồng thời phù hợp với giờ rảnh của ứng viên và người được phân công.
BR-11
Trong cùng đợt, hai buổi giao nhau về thời gian nếu chúng có chung ứng viên, người phỏng vấn hoặc phòng thì bị xung đột. So trùng ứng viên theo người, kể cả khi hai hồ sơ thuộc hai vị trí khác nhau. Hai buổi liền kề được phép, ví dụ 09:00–09:20 và 09:20–09:40.
BR-12
Xếp không được thì giữ hồ sơ ở trạng thái Qua vòng CV và đánh dấu Chưa xếp. Ban tuyển dụng xử lý nguyên nhân ở bản nháp.


5.2 Xác nhận lịch
BR-13 · Điều kiện xác nhận. Đã đóng đơn, toàn bộ hồ sơ đã được duyệt, mỗi hồ sơ Qua vòng CV có đúng một lịch hợp lệ và danh sách còn 0 Chưa xếp, 0 Xung đột. Nếu có mục chưa đạt, hiển thị mục cần xử lý và giữ bản nháp. Nếu không có hồ sơ qua vòng CV, bỏ qua bước xác nhận lịch phỏng vấn.
BR-14 · Sau khi xác nhận. Hiển thị lịch Đã xác nhận (Confirmed) cho đúng ứng viên và người phỏng vấn. Khóa cấu hình đợt, nội dung hồ sơ đã nộp, quyết định vòng CV và lịch. Phần đánh giá và kết quả cuối vẫn được ghi ở giai đoạn sau. Ban tuyển dụng có thể xuất lịch để tra cứu hoặc vận hành.

6. Đánh giá và công bố kết quả
1. Sau khi buổi phỏng vấn đã diễn ra, người phỏng vấn được giao gửi một bản đánh giá cho hồ sơ tương ứng. Ban tuyển dụng xem đánh giá khi quyết định kết quả.
2. Ban tuyển dụng ghi Đạt (Pass) hoặc Không đạt (Fail) theo từng hồ sơ sau phỏng vấn, rồi công bố quyết định. Ứng viên xem quyết định đã công bố và nhận thông báo trong hệ thống.
3. Hồ sơ bị loại ở vòng CV hiển thị kết quả vòng CV và kết thúc ở nhánh đó. Với hồ sơ qua vòng CV, xác nhận lịch và công bố kết quả là hai thao tác ở hai thời điểm khác nhau.
Đối tượng nghiệp vụ và quan hệ
Đối tượng
Thông tin và quan hệ
Đợt tuyển
Tên, mô tả, hướng dẫn, giờ mở và đóng đơn, cấu hình phỏng vấn. Một đợt có nhiều vị trí và nhiều hồ sơ.
Ban và vị trí
Một ban có thể có nhiều vị trí. Vị trí tuyển thuộc một đợt, có chỉ tiêu, mô tả và yêu cầu. Ban thể hiện đơn vị chuyên môn.
Hồ sơ ứng tuyển
Gắn với đúng một ứng viên, một đợt và một vị trí. Có thông tin sinh viên, CV, SOP, giờ rảnh, thời điểm nộp, trạng thái vòng CV và ghi chú nội bộ.
Phân công và giờ rảnh
Một người phỏng vấn có thể phụ trách nhiều vị trí. Lưu các khung giờ rảnh dùng cho việc xếp lịch.
Phòng và lịch hẹn
Buổi phỏng vấn gắn một hồ sơ, một người phỏng vấn, một phòng và một khoảng giờ. Phòng được chọn từ danh mục có sẵn.
Đánh giá và kết quả
Một buổi đã diễn ra có tối đa một bản đánh giá của người được giao. Kết quả tuyển cuối và thời điểm công bố gắn với hồ sơ.


7. Ngoài phạm vi nghiệp vụ
Nhiều CLB hoặc nhiều đợt đang hoạt động song song, tự đăng ký hoặc khôi phục tài khoản, xác minh sinh viên, đăng nhập liên kết với trường.
Nhiều vòng phỏng vấn, nhiều người phỏng vấn trong một buổi, đổi lịch đã xác nhận, tạo phòng động, đặt phòng của trường, kiểm tra trùng lịch giữa các đợt và tối ưu lịch quy mô lớn.
Chấm CV bằng AI, tự xếp hạng ứng viên, tùy biến biểu mẫu, báo cáo nâng cao hoặc nhật ký kiểm toán.
Email, SMS, push, đồng bộ lịch bên ngoài, trung tâm thông báo riêng, chat, gọi video và ứng dụng di động riêng.
Quản lý thành viên sau tuyển, quản lý sự kiện, phân công việc nội bộ và thanh toán.